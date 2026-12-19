"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { BUSINESS_EMOJIS, type Business } from "@/lib/types";
import type { Notify } from "./Shell";

export default function ProfileDialog({ business, onClose, notify, onSaved }: { business: Business; onClose: () => void; notify: Notify; onSaved: () => void }) {
  const [name, setName] = useState(business.name);
  const [emoji, setEmoji] = useState(business.emoji);
  const [kind, setKind] = useState(business.kind);
  const [busy, setBusy] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase().from("businesses").update({ name: name.trim(), emoji, kind: kind.trim() }).eq("id", business.id);
    setBusy(false);
    if (error) notify(error.message, "error");
    else { notify("Commerce mis à jour"); onSaved(); onClose(); }
  }

  return (
    <div className="fixed inset-0 z-40 grid place-items-center bg-ink/40 p-4" onClick={onClose}>
      <form onSubmit={save} onClick={(e) => e.stopPropagation()} className="card w-full max-w-sm p-5 space-y-3" role="dialog" aria-modal="true">
        <h2 className="font-serif text-lg font-semibold">Mon commerce</h2>
        <div className="flex gap-2">
          <select className="field w-16 text-xl px-2" value={emoji} onChange={(e) => setEmoji(e.target.value)} aria-label="Emoji">
            {[...new Set([emoji, ...BUSINESS_EMOJIS])].map((e) => <option key={e}>{e}</option>)}
          </select>
          <input className="field" value={name} onChange={(e) => setName(e.target.value)} minLength={2} maxLength={80} required aria-label="Nom" />
        </div>
        <input className="field" value={kind} onChange={(e) => setKind(e.target.value)} placeholder="Type de commerce" aria-label="Type" />
        <div className="flex gap-2 pt-1">
          <button type="button" className="btn btn-ghost flex-1" onClick={onClose}>Annuler</button>
          <button className="btn btn-primary flex-1" disabled={busy}>Enregistrer</button>
        </div>
      </form>
    </div>
  );
}
