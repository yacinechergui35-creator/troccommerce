"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";
import type { Business, Product } from "@/lib/types";
import type { Notify } from "./Shell";
import { SwapIcon, XIcon } from "./Icons";

export default function ProposeModal({
  target, business, myProducts, onClose, onDone, notify,
}: {
  target: Product;
  business?: Business;
  myProducts: Product[];
  onClose: () => void;
  onDone: () => void;
  notify: Notify;
}) {
  const [wantQty, setWantQty] = useState(1);
  const [offerId, setOfferId] = useState(myProducts[0]?.id ?? "");
  const [offerQty, setOfferQty] = useState(1);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const offer = myProducts.find((p) => p.id === offerId);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!offer) return;
    setBusy(true);
    const { error } = await supabase().rpc("propose_exchange", {
      p_requested_product_id: target.id,
      p_requested_qty: wantQty,
      p_offered_product_id: offer.id,
      p_offered_qty: offerQty,
      p_message: message.trim(),
    });
    setBusy(false);
    if (error) notify(error.message, "error");
    else onDone();
  }

  return (
    <div className="fixed inset-0 z-40 flex items-end sm:items-center justify-center bg-ink/40 p-0 sm:p-4" onClick={onClose}>
      <form
        onSubmit={submit}
        onClick={(e) => e.stopPropagation()}
        className="card w-full sm:max-w-md rounded-b-none sm:rounded-b-[14px] p-5 space-y-4 max-h-[92dvh] overflow-y-auto"
        role="dialog"
        aria-modal="true"
        aria-labelledby="propose-title"
      >
        <div className="flex items-center justify-between">
          <h2 id="propose-title" className="font-serif text-lg font-semibold">Proposer un échange</h2>
          <button type="button" className="text-muted p-1" onClick={onClose} aria-label="Fermer"><XIcon /></button>
        </div>

        <section className="space-y-2">
          <div className="label-mono">Vous demandez à {business?.emoji} {business?.name}</div>
          <div className="flex items-center gap-3 rounded-lg bg-sand/50 p-3">
            <span className="text-2xl">{target.emoji}</span>
            <div className="flex-1 min-w-0">
              <div className="font-medium">{target.name}</div>
              <div className="font-mono text-xs text-muted">{target.quantity} {target.unit} disponibles</div>
            </div>
            <input type="number" className="field w-20 text-center" min={1} max={target.quantity} value={wantQty}
              onChange={(e) => setWantQty(Math.max(1, Math.min(target.quantity, Number(e.target.value) || 1)))} aria-label="Quantité demandée" />
          </div>
        </section>

        <div className="flex justify-center text-gold"><SwapIcon size={20} /></div>

        <section className="space-y-2">
          <div className="label-mono">Vous donnez en échange</div>
          {myProducts.length === 0 ? (
            <p className="text-sm text-muted rounded-lg bg-sand/50 p-3">
              Ajoutez d&apos;abord un produit dans « Mon stock » pour pouvoir proposer un échange.
            </p>
          ) : (
            <div className="flex gap-2">
              <select className="field" value={offerId} onChange={(e) => { setOfferId(e.target.value); setOfferQty(1); }} aria-label="Produit offert">
                {myProducts.map((p) => <option key={p.id} value={p.id}>{p.emoji} {p.name} ({p.quantity} {p.unit})</option>)}
              </select>
              <input type="number" className="field w-20 text-center" min={1} max={offer?.quantity ?? 1} value={offerQty}
                onChange={(e) => setOfferQty(Math.max(1, Math.min(offer?.quantity ?? 1, Number(e.target.value) || 1)))} aria-label="Quantité offerte" />
            </div>
          )}
        </section>

        <section className="space-y-2">
          <div className="label-mono">Message (facultatif)</div>
          <textarea className="field min-h-20" maxLength={500} placeholder="On teste un échange pour notre carte d'automne ?" value={message} onChange={(e) => setMessage(e.target.value)} />
        </section>

        <div className="flex gap-2">
          <button type="button" className="btn btn-ghost flex-1" onClick={onClose}>Annuler</button>
          <button className="btn btn-primary flex-1" disabled={busy || !offer}>{busy ? "Envoi…" : "Envoyer la proposition"}</button>
        </div>
      </form>
    </div>
  );
}
