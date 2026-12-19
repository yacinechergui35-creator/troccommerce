"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useTroc } from "./useTroc";
import Vitrine from "./Vitrine";
import Stock from "./Stock";
import Exchanges from "./Exchanges";
import Messages from "./Messages";
import ProfileDialog from "./ProfileDialog";
import { BoxesIcon, ChatIcon, CheckCircleIcon, CheckIcon, ChevronIcon, ClockIcon, StoreIcon, SwapIcon } from "./Icons";

export type Tab = "vitrine" | "stock" | "echanges" | "messages";
export type Notify = (text: string, kind?: "ok" | "error") => void;

export default function Shell({ userId }: { userId: string }) {
  const data = useTroc(userId);
  const [tab, setTab] = useState<Tab>("vitrine");
  const [chatWith, setChatWith] = useState<string | null>(null);
  const [toast, setToast] = useState<{ text: string; kind: "ok" | "error" } | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const notify: Notify = useCallback((text, kind = "ok") => {
    setToast({ text, kind });
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3200);
  }, []);
  useEffect(() => () => { if (toastTimer.current) clearTimeout(toastTimer.current); }, []);

  const me = data.businesses.find((b) => b.id === userId);
  const myProducts = useMemo(() => data.products.filter((p) => p.business_id === userId), [data.products, userId]);
  const pending = data.exchanges.filter((e) => e.status === "pending").length;
  const concluded = data.exchanges.filter((e) => e.status === "accepted").length;

  const openChat = (businessId: string) => {
    setChatWith(businessId);
    setTab("messages");
  };

  const tabs: { id: Tab; label: string; icon: React.ReactNode; count?: number; highlight?: boolean }[] = [
    { id: "vitrine", label: "Vitrine", icon: <StoreIcon /> },
    { id: "stock", label: "Mon stock", icon: <BoxesIcon />, count: myProducts.length },
    { id: "echanges", label: "Échanges", icon: <SwapIcon />, count: pending },
    { id: "messages", label: "Messages", icon: <ChatIcon />, count: data.unread || undefined, highlight: data.unread > 0 },
  ];

  return (
    <div className="min-h-dvh max-w-2xl mx-auto pb-16">
      <header className="sticky top-0 z-30 bg-sand/95 backdrop-blur">
        <div className="flex items-center justify-between gap-3 px-4 pt-4 pb-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="grid place-items-center size-10 rounded-xl bg-ink text-white shrink-0"><SwapIcon size={18} /></span>
            <span className="text-lg sm:text-xl font-bold tracking-tight hidden min-[360px]:inline">Troc<span className="text-forest">Commerce</span></span>
          </div>
          <div className="relative">
            <button
              className="flex items-center gap-2 bg-paper border border-line rounded-xl pl-1.5 pr-2.5 py-1.5 max-w-[190px] sm:max-w-[240px]"
              onClick={() => setMenuOpen((o) => !o)}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
            >
              <span className="grid place-items-center size-8 rounded-full bg-sand text-lg shrink-0">{me?.emoji ?? "🏪"}</span>
              <span className="truncate text-[15px]">{me?.name ?? "Mon commerce"}</span>
              <ChevronIcon className="shrink-0 text-muted" />
            </button>
            {menuOpen && (
              <>
                <button className="fixed inset-0 z-10 cursor-default" aria-label="Fermer le menu" onClick={() => setMenuOpen(false)} />
                <div role="menu" className="card absolute right-0 mt-2 z-20 w-56 p-1.5 text-sm">
                  <div className="px-3 py-2 text-muted text-xs">{me?.kind}</div>
                  <button role="menuitem" className="w-full text-left px-3 py-2 rounded-lg hover:bg-sand/60" onClick={() => { setMenuOpen(false); setProfileOpen(true); }}>
                    Modifier mon commerce
                  </button>
                  <button role="menuitem" className="w-full text-left px-3 py-2 rounded-lg hover:bg-sand/60 text-danger" onClick={() => supabase().auth.signOut()}>
                    Se déconnecter
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
        <nav className="flex border-b border-line px-1 sm:px-2" role="tablist">
          {tabs.map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`flex-1 sm:flex-none flex items-center justify-center gap-1 sm:gap-1.5 px-1.5 sm:px-3 py-3 text-[13.5px] sm:text-[15px] whitespace-nowrap border-b-2 -mb-px transition-colors ${
                tab === t.id ? "border-forest text-forest font-medium" : "border-transparent text-ink/75 hover:text-ink"
              }`}
            >
              <span className="hidden min-[420px]:inline">{t.icon}</span>
              {t.label}
              {t.count !== undefined && (
                <span className={`text-[11px] rounded-md px-1.5 py-0.5 font-medium ${
                  t.highlight ? "bg-gold text-white" : tab === t.id ? "bg-forest text-white" : "bg-line/70 text-ink/70"
                }`}>{t.count}</span>
              )}
            </button>
          ))}
        </nav>
      </header>

      <main className="px-4 pt-4 space-y-4">
        {data.error && <div className="card p-3 text-sm text-danger">Erreur de chargement : {data.error}</div>}

        {tab !== "messages" && (
          <div className="grid grid-cols-3 gap-2.5">
            <Stat icon={<BoxesIcon size={12} />} label="Produits en stock" value={myProducts.length} />
            <Stat icon={<ClockIcon size={12} />} label="Échanges en attente" value={pending} />
            <Stat icon={<CheckCircleIcon size={12} />} label="Échanges conclus" value={concluded} />
          </div>
        )}

        {data.loading ? (
          <div className="space-y-3">{[0, 1, 2].map((i) => <div key={i} className="card h-32 animate-pulse" />)}</div>
        ) : (
          <>
            {tab === "vitrine" && <Vitrine userId={userId} data={data} myProducts={myProducts} notify={notify} onChat={openChat} />}
            {tab === "stock" && <Stock userId={userId} products={myProducts} notify={notify} onChanged={data.reload} />}
            {tab === "echanges" && <Exchanges userId={userId} data={data} notify={notify} onChat={openChat} />}
            {tab === "messages" && (
              <Messages userId={userId} businesses={data.businesses} exchanges={data.exchanges} chatWith={chatWith} setChatWith={setChatWith} onRead={data.reload} />
            )}
          </>
        )}
      </main>

      {profileOpen && me && <ProfileDialog business={me} onClose={() => setProfileOpen(false)} notify={notify} onSaved={data.reload} />}

      {toast && (
        <div className="fixed bottom-5 inset-x-0 z-50 flex justify-center px-4 pointer-events-none">
          <div role="status" className={`pointer-events-auto flex items-center gap-2.5 rounded-xl px-4 py-3 text-sm text-white shadow-lg max-w-sm ${toast.kind === "error" ? "bg-danger" : "bg-ink"}`}>
            {toast.kind === "ok" && <CheckIcon />}
            {toast.text}
          </div>
        </div>
      )}
    </div>
  );
}

function Stat({ icon, label, value }: { icon: React.ReactNode; label: string; value: number }) {
  return (
    <div className="card px-3 py-3">
      <div className="flex gap-1.5 items-start text-muted">
        <span className="mt-0.5">{icon}</span>
        <span className="label-mono leading-snug">{label}</span>
      </div>
      <div className="text-2xl font-semibold mt-2">{value}</div>
    </div>
  );
}
