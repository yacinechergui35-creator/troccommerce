"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { CATEGORIES, PRODUCT_EMOJIS, type Category, type Product } from "@/lib/types";
import type { Notify } from "./Shell";
import { PlusIcon, TrashIcon, XIcon } from "./Icons";

export default function Stock({ userId, products, notify, onChanged }: { userId: string; products: Product[]; notify: Notify; onChanged: () => void }) {
  const [adding, setAdding] = useState(false);
  const [confirmId, setConfirmId] = useState<string | null>(null);

  async function remove(id: string) {
    const { error } = await supabase().from("products").delete().eq("id", id);
    setConfirmId(null);
    if (error) notify(error.message, "error");
    else { notify("Produit retiré du stock"); onChanged(); }
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between pt-1">
        <h2 className="font-serif text-xl font-semibold">Votre inventaire</h2>
        {adding ? (
          <button className="btn bg-line/70 text-ink" onClick={() => setAdding(false)}><XIcon size={14} /> Annuler</button>
        ) : (
          <button className="btn btn-dark" onClick={() => setAdding(true)}><PlusIcon size={14} /> Ajouter un produit</button>
        )}
      </div>

      {adding && <AddForm userId={userId} notify={notify} onDone={() => { setAdding(false); onChanged(); }} />}

      {products.length === 0 && !adding && (
        <div className="card p-8 text-center text-muted text-sm">Votre stock est vide. Ajoutez vos premiers produits à échanger.</div>
      )}

      {[...products].reverse().map((p) => (
        <article key={p.id} className="card p-4">
          <div className="flex gap-3">
            <div className="text-2xl leading-none pt-0.5">{p.emoji}</div>
            <div className="flex-1 min-w-0">
              <div className="flex items-start justify-between gap-2">
                <h3 className="font-semibold text-[15px]">{p.name}</h3>
                {confirmId === p.id ? (
                  <div className="flex gap-1.5">
                    <button className="btn btn-ghost text-xs px-2 py-1" onClick={() => setConfirmId(null)}>Garder</button>
                    <button className="btn text-xs px-2 py-1 bg-danger text-white" onClick={() => remove(p.id)}>Supprimer</button>
                  </div>
                ) : (
                  <button className="text-danger p-1 -m-1" onClick={() => setConfirmId(p.id)} aria-label={`Supprimer ${p.name}`}><TrashIcon /></button>
                )}
              </div>
              <span className="tag inline-block mt-1.5">{p.category}</span>
              <p className="text-[14px] text-ink/80 mt-2">
                {p.received_in_exchange && <span className="text-gold">Reçu en échange · </span>}
                {p.description}
              </p>
              <div className="font-mono text-[13px] text-ink/80 mt-2">{p.quantity} {p.unit}</div>
            </div>
          </div>
        </article>
      ))}
    </div>
  );
}

function AddForm({ userId, notify, onDone }: { userId: string; notify: Notify; onDone: () => void }) {
  const [emoji, setEmoji] = useState(PRODUCT_EMOJIS[0]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [name, setName] = useState("");
  const [category, setCategory] = useState<Category>("Alimentaire");
  const [quantity, setQuantity] = useState("");
  const [unit, setUnit] = useState("unités");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const qty = Number(quantity);
    if (!name.trim() || !Number.isFinite(qty) || qty <= 0) {
      notify("Indiquez un nom et une quantité supérieure à 0", "error");
      return;
    }
    setBusy(true);
    const { error } = await supabase().from("products").insert({
      business_id: userId, emoji, name: name.trim(), category,
      quantity: Math.floor(qty), unit: unit.trim() || "unités", description: description.trim(),
    });
    setBusy(false);
    if (error) notify(error.message, "error");
    else { notify("Produit ajouté au stock"); onDone(); }
  }

  return (
    <form onSubmit={submit} className="card p-4 space-y-3">
      <div className="flex gap-2 relative">
        <button type="button" className="field w-14 shrink-0 text-xl grid place-items-center px-0" onClick={() => setPickerOpen((o) => !o)} aria-label="Choisir un emoji">
          {emoji}
        </button>
        {pickerOpen && (
          <div className="card absolute top-12 left-0 z-10 p-2 grid grid-cols-5 gap-1 w-60">
            {PRODUCT_EMOJIS.map((e) => (
              <button type="button" key={e} className="text-xl rounded-lg hover:bg-sand p-1.5" onClick={() => { setEmoji(e); setPickerOpen(false); }}>{e}</button>
            ))}
          </div>
        )}
        <input className="field" placeholder="Nom du produit" value={name} onChange={(e) => setName(e.target.value)} required maxLength={80} />
      </div>
      <select className="field py-1.5" value={category} onChange={(e) => setCategory(e.target.value as Category)} aria-label="Catégorie">
        {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
      </select>
      <div className="flex gap-2">
        <input className="field" type="number" inputMode="numeric" min={1} placeholder="Quantité" value={quantity} onChange={(e) => setQuantity(e.target.value)} required />
        <input className="field" placeholder="unités" value={unit} onChange={(e) => setUnit(e.target.value)} maxLength={30} aria-label="Unité" />
      </div>
      <textarea className="field min-h-16" placeholder="Description courte" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={200} />
      <button className="btn btn-primary w-full py-2.5" disabled={busy}>{busy ? "Ajout…" : "Ajouter au stock"}</button>
    </form>
  );
}
