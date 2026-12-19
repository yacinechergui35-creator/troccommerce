"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { STATUS_LABEL, type Business, type Exchange } from "@/lib/types";
import type { useTroc } from "./useTroc";
import type { Notify } from "./Shell";
import { ChatIcon, CheckIcon, InboxIcon, SendIcon, XIcon } from "./Icons";

type Data = ReturnType<typeof useTroc>;

const order = (a: Exchange, b: Exchange) =>
  Number(b.status === "pending") - Number(a.status === "pending") || b.created_at.localeCompare(a.created_at);

export default function Exchanges({ userId, data, notify, onChat }: { userId: string; data: Data; notify: Notify; onChat: (id: string) => void }) {
  const byId = new Map(data.businesses.map((b) => [b.id, b]));
  const received = data.exchanges.filter((e) => e.receiver_id === userId).sort(order);
  const sent = data.exchanges.filter((e) => e.proposer_id === userId).sort(order);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function act(fn: "accept_exchange" | "refuse_exchange" | "cancel_exchange", id: string, ok: string) {
    setBusyId(id);
    const { error } = await supabase().rpc(fn, { p_exchange_id: id });
    setBusyId(null);
    if (error) notify(error.message, "error");
    else { notify(ok); data.reload(); }
  }

  return (
    <div className="space-y-6">
      <section className="space-y-3">
        <h2 className="flex items-center gap-2 font-serif text-lg font-semibold"><InboxIcon /> Propositions reçues</h2>
        {received.length === 0 && <Empty text="Aucune proposition reçue pour l'instant." />}
        {received.map((e) => (
          <Ticket key={e.id} ex={e} other={byId.get(e.proposer_id)} incoming onChat={onChat}>
            {e.status === "pending" && (
              <div className="grid grid-cols-2 gap-2 mt-3">
                <button className="btn btn-primary" disabled={busyId === e.id}
                  onClick={() => act("accept_exchange", e.id, "Échange conclu, les stocks ont été mis à jour")}>
                  <CheckIcon size={14} /> Accepter
                </button>
                <button className="btn btn-ghost" disabled={busyId === e.id}
                  onClick={() => act("refuse_exchange", e.id, "Proposition refusée")}>
                  <XIcon size={14} /> Refuser
                </button>
              </div>
            )}
          </Ticket>
        ))}
      </section>

      <section className="space-y-3">
        <h2 className="flex items-center gap-2 font-serif text-lg font-semibold"><SendIcon /> Propositions envoyées</h2>
        {sent.length === 0 && <Empty text="Vous n'avez encore rien proposé. Parcourez la vitrine !" />}
        {sent.map((e) => (
          <Ticket key={e.id} ex={e} other={byId.get(e.receiver_id)} onChat={onChat}>
            {e.status === "pending" && (
              <button className="btn btn-ghost w-full mt-3 text-[13px]" disabled={busyId === e.id}
                onClick={() => act("cancel_exchange", e.id, "Proposition annulée")}>
                <XIcon size={13} /> Annuler la proposition
              </button>
            )}
          </Ticket>
        ))}
      </section>
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return <div className="card p-6 text-center text-muted text-sm">{text}</div>;
}

function Ticket({
  ex, other, incoming, children, onChat,
}: { ex: Exchange; other?: Business; incoming?: boolean; children?: React.ReactNode; onChat: (id: string) => void }) {
  const pending = ex.status === "pending";
  const give = incoming
    ? { label: "Ils donnent", emoji: ex.offered_emoji, name: ex.offered_name, qty: ex.offered_qty, unit: ex.offered_unit }
    : { label: "Vous donnez", emoji: ex.offered_emoji, name: ex.offered_name, qty: ex.offered_qty, unit: ex.offered_unit };
  const get = incoming
    ? { label: "Ils demandent", emoji: ex.requested_emoji, name: ex.requested_name, qty: ex.requested_qty, unit: ex.requested_unit }
    : { label: "Vous demandez", emoji: ex.requested_emoji, name: ex.requested_name, qty: ex.requested_qty, unit: ex.requested_unit };
  const statusClass =
    ex.status === "pending" ? "border-gold/70 text-gold bg-gold-soft/60"
    : ex.status === "accepted" ? "border-forest/50 text-forest bg-forest/10"
    : "border-line text-muted";

  return (
    <article className={`card p-4 relative ${pending && incoming ? "border-gold/60" : ""} ${ex.status === "accepted" ? "border-forest/40" : ""} ${!pending && ex.status !== "accepted" ? "opacity-70" : ""}`}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="grid place-items-center size-7 rounded-full bg-sand">{other?.emoji}</span>
          <span className="text-[16px] truncate">{other?.name ?? "Commerce"}</span>
        </div>
        <div className="flex items-center gap-2">
          {other && (
            <button className="text-muted hover:text-forest p-1" onClick={() => onChat(other.id)} aria-label={`Discuter avec ${other.name}`} title="Discuter">
              <ChatIcon />
            </button>
          )}
          <span className={`tag ${statusClass}`}>{STATUS_LABEL[ex.status]}</span>
        </div>
      </div>

      <Line {...give} />
      {/* séparateur façon ticket */}
      <div className="relative my-2.5">
        <div className="border-t border-dashed border-line" />
        <span className="absolute -left-[23px] -top-[7px] size-3.5 rounded-full bg-sand border border-line" />
        <span className="absolute -right-[23px] -top-[7px] size-3.5 rounded-full bg-sand border border-line" />
      </div>
      <Line {...get} />

      {ex.message && <p className="italic text-[13.5px] text-ink/75 mt-2.5">&ldquo;{ex.message}&rdquo;</p>}
      {children}
    </article>
  );
}

function Line({ label, emoji, name, qty, unit }: { label: string; emoji: string; name: string; qty: number; unit: string }) {
  return (
    <div className="mt-2">
      <div className="label-mono">{label}</div>
      <div className="flex items-center gap-2 mt-1 text-[15px]">
        <span className="text-lg">{emoji}</span>
        <span className="font-medium">{name}</span>
        <span className="text-ink/70">· {qty} {unit}</span>
      </div>
    </div>
  );
}
