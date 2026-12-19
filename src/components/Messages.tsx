"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import type { Business, Exchange, Message } from "@/lib/types";
import { ArrowLeftIcon, ChatIcon, SendIcon } from "./Icons";

const time = (iso: string) => {
  const d = new Date(iso);
  const today = new Date().toDateString() === d.toDateString();
  return today
    ? d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })
    : d.toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
};

export default function Messages({
  userId, businesses, exchanges, chatWith, setChatWith, onRead,
}: {
  userId: string;
  businesses: Business[];
  exchanges: Exchange[];
  chatWith: string | null;
  setChatWith: (id: string | null) => void;
  onRead: () => void;
}) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const byId = useMemo(() => new Map(businesses.map((b) => [b.id, b])), [businesses]);

  useEffect(() => {
    const sb = supabase();
    let alive = true;
    sb.from("messages").select("*").order("created_at", { ascending: true }).limit(1000).then(({ data }) => {
      if (!alive) return;
      setMessages((data as Message[]) ?? []);
      setLoading(false);
    });
    const ch = sb
      .channel(`messages-${userId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, (payload) => {
        const m = payload.new as Message;
        if (m.sender_id !== userId && m.recipient_id !== userId) return;
        setMessages((prev) => (prev.some((x) => x.id === m.id) ? prev : [...prev, m]));
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "messages" }, (payload) => {
        const m = payload.new as Message;
        setMessages((prev) => prev.map((x) => (x.id === m.id ? m : x)));
      })
      .subscribe();
    return () => { alive = false; sb.removeChannel(ch); };
  }, [userId]);

  const conversations = useMemo(() => {
    const map = new Map<string, { last: Message; unread: number }>();
    for (const m of messages) {
      const other = m.sender_id === userId ? m.recipient_id : m.sender_id;
      const c = map.get(other) ?? { last: m, unread: 0 };
      c.last = m;
      if (m.recipient_id === userId && !m.read_at) c.unread++;
      map.set(other, c);
    }
    return [...map.entries()].sort((a, b) => b[1].last.created_at.localeCompare(a[1].last.created_at));
  }, [messages, userId]);

  if (chatWith) {
    return (
      <Thread
        userId={userId}
        other={byId.get(chatWith)}
        otherId={chatWith}
        messages={messages.filter((m) => (m.sender_id === chatWith && m.recipient_id === userId) || (m.sender_id === userId && m.recipient_id === chatWith))}
        pendingExchange={exchanges.find((e) => e.status === "pending" && [e.proposer_id, e.receiver_id].includes(chatWith))}
        onBack={() => setChatWith(null)}
        onSent={(m) => setMessages((prev) => (prev.some((x) => x.id === m.id) ? prev : [...prev, m]))}
        onRead={onRead}
      />
    );
  }

  const others = businesses.filter((b) => b.id !== userId && !conversations.some(([id]) => id === b.id));

  return (
    <div className="space-y-3">
      <h2 className="font-serif text-xl font-semibold pt-1">Messages</h2>
      {loading ? (
        <div className="card h-24 animate-pulse" />
      ) : conversations.length === 0 ? (
        <div className="card p-6 text-center text-muted text-sm">
          Aucune conversation. Écrivez à un confrère pour négocier un échange.
        </div>
      ) : (
        <div className="card divide-y divide-line overflow-hidden">
          {conversations.map(([id, c]) => {
            const b = byId.get(id);
            return (
              <button key={id} className="w-full flex items-center gap-3 p-3.5 text-left hover:bg-sand/40" onClick={() => setChatWith(id)}>
                <span className="grid place-items-center size-10 rounded-full bg-sand text-xl shrink-0">{b?.emoji}</span>
                <div className="flex-1 min-w-0">
                  <div className="flex justify-between gap-2">
                    <span className={`truncate ${c.unread ? "font-semibold" : ""}`}>{b?.name ?? "Commerce"}</span>
                    <span className="font-mono text-[11px] text-muted shrink-0">{time(c.last.created_at)}</span>
                  </div>
                  <div className="flex justify-between gap-2 mt-0.5">
                    <span className={`text-sm truncate ${c.unread ? "text-ink" : "text-muted"}`}>
                      {c.last.sender_id === userId ? "Vous : " : ""}{c.last.body}
                    </span>
                    {c.unread > 0 && <span className="text-[11px] bg-gold text-white rounded-full px-1.5 min-w-5 text-center">{c.unread}</span>}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {others.length > 0 && (
        <div className="space-y-2 pt-2">
          <div className="label-mono">Démarrer une conversation</div>
          <div className="flex flex-wrap gap-2">
            {others.map((b) => (
              <button key={b.id} className="btn btn-ghost text-[13px] py-1.5" onClick={() => setChatWith(b.id)}>
                <span>{b.emoji}</span> {b.name}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function Thread({
  userId, other, otherId, messages, pendingExchange, onBack, onSent, onRead,
}: {
  userId: string;
  other?: Business;
  otherId: string;
  messages: Message[];
  pendingExchange?: Exchange;
  onBack: () => void;
  onSent: (m: Message) => void;
  onRead: () => void;
}) {
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  const unreadIds = messages.filter((m) => m.recipient_id === userId && !m.read_at).map((m) => m.id);
  const unreadKey = unreadIds.join(",");

  const markRead = useCallback(async (ids: string[]) => {
    if (!ids.length) return;
    await supabase().from("messages").update({ read_at: new Date().toISOString() }).in("id", ids);
    onRead();
  }, [onRead]);

  useEffect(() => {
    if (unreadKey) markRead(unreadKey.split(","));
  }, [unreadKey, markRead]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const body = text.trim();
    if (!body) return;
    setSending(true);
    setError(null);
    const { data, error } = await supabase()
      .from("messages")
      .insert({ sender_id: userId, recipient_id: otherId, body, exchange_id: pendingExchange?.id ?? null })
      .select()
      .single();
    setSending(false);
    if (error) setError(error.message);
    else { setText(""); onSent(data as Message); }
  }

  return (
    <div className="card flex flex-col h-[calc(100dvh-170px)] min-h-[420px] overflow-hidden">
      <div className="flex items-center gap-3 p-3 border-b border-line">
        <button className="p-1 text-muted" onClick={onBack} aria-label="Retour"><ArrowLeftIcon /></button>
        <span className="grid place-items-center size-9 rounded-full bg-sand text-lg">{other?.emoji}</span>
        <div className="min-w-0">
          <div className="font-medium truncate">{other?.name ?? "Commerce"}</div>
          <div className="text-xs text-muted">{other?.kind}</div>
        </div>
      </div>

      {pendingExchange && (
        <div className="px-3 py-2 bg-gold-soft/60 border-b border-line text-[13px]">
          Échange en cours : {pendingExchange.offered_emoji} {pendingExchange.offered_qty} {pendingExchange.offered_name} ⇄{" "}
          {pendingExchange.requested_emoji} {pendingExchange.requested_qty} {pendingExchange.requested_name}
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {messages.length === 0 && (
          <div className="h-full grid place-items-center text-center text-muted text-sm px-6">
            <div><ChatIcon size={22} className="mx-auto mb-2" />Dites bonjour et négociez votre échange.</div>
          </div>
        )}
        {messages.map((m) => {
          const mine = m.sender_id === userId;
          return (
            <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-[14.5px] whitespace-pre-wrap break-words ${
                mine ? "bg-forest text-white rounded-br-md" : "bg-white border border-line rounded-bl-md"
              }`}>
                {m.body}
                <div className={`font-mono text-[10px] mt-1 ${mine ? "text-white/70 text-right" : "text-muted"}`}>
                  {time(m.created_at)}{mine && m.read_at ? " · lu" : ""}
                </div>
              </div>
            </div>
          );
        })}
        <div ref={endRef} />
      </div>

      <form onSubmit={send} className="flex gap-2 p-3 border-t border-line">
        <input className="field" placeholder="Votre message…" value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} aria-label="Message" />
        <button className="btn btn-primary px-3" disabled={sending || !text.trim()} aria-label="Envoyer"><SendIcon /></button>
      </form>
      {error && <p className="px-3 pb-2 text-sm text-danger">{error}</p>}
    </div>
  );
}
