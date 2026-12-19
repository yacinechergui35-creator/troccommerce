"use client";

import { useMemo, useState } from "react";
import { CATEGORIES, type Product } from "@/lib/types";
import type { useTroc } from "./useTroc";
import type { Notify } from "./Shell";
import ProposeModal from "./ProposeModal";
import { ChatIcon, SearchIcon, SwapIcon } from "./Icons";

type Data = ReturnType<typeof useTroc>;

export default function Vitrine({
  userId, data, myProducts, notify, onChat,
}: { userId: string; data: Data; myProducts: Product[]; notify: Notify; onChat: (id: string) => void }) {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("Toutes");
  const [target, setTarget] = useState<Product | null>(null);

  const byId = useMemo(() => new Map(data.businesses.map((b) => [b.id, b])), [data.businesses]);
  const items = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return data.products.filter((p) => {
      if (p.business_id === userId || p.quantity <= 0) return false;
      if (cat !== "Toutes" && p.category !== cat) return false;
      if (!needle) return true;
      const b = byId.get(p.business_id);
      return [p.name, p.description, p.category, b?.name].some((s) => s?.toLowerCase().includes(needle));
    });
  }, [data.products, userId, cat, q, byId]);

  return (
    <div className="space-y-3">
      <label className="relative block">
        <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
        <input className="field pl-9" placeholder="Rechercher un produit chez vos confrères..." value={q} onChange={(e) => setQ(e.target.value)} />
      </label>
      <select className="field py-1.5" value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Catégorie">
        <option>Toutes</option>
        {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
      </select>

      {items.length === 0 ? (
        <div className="card p-8 text-center text-muted text-sm">
          {data.products.some((p) => p.business_id !== userId)
            ? "Aucun produit ne correspond à votre recherche."
            : "Aucun autre commerce n'a encore publié de produit. Invitez vos voisins commerçants !"}
        </div>
      ) : (
        items.map((p) => {
          const b = byId.get(p.business_id);
          return (
            <article key={p.id} className="card p-4">
              <div className="flex gap-3">
                <div className="text-2xl leading-none pt-0.5">{p.emoji}</div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="font-semibold text-[15px]">{p.name}</h3>
                      <div className="flex items-center gap-1.5 mt-0.5 text-[15px]">
                        <span className="grid place-items-center size-6 rounded-full bg-sand text-sm">{b?.emoji}</span>
                        <span className="truncate">{b?.name}</span>
                      </div>
                    </div>
                    <span className="tag">{p.category}</span>
                  </div>
                </div>
              </div>
              {p.description && <p className="text-[14.5px] text-ink/80 mt-2.5">{p.description}</p>}
              <div className="flex items-center justify-between gap-2 mt-3">
                <span className="font-mono text-[12.5px] text-ink/80 min-w-0">{p.quantity} {p.unit} disponibles</span>
                <div className="flex gap-1.5 shrink-0">
                  <button className="btn btn-ghost px-2" onClick={() => onChat(p.business_id)} aria-label={`Écrire à ${b?.name}`} title="Discuter">
                    <ChatIcon />
                  </button>
                  <button className="btn btn-primary" onClick={() => setTarget(p)}>
                    <SwapIcon /> Proposer un échange
                  </button>
                </div>
              </div>
            </article>
          );
        })
      )}

      {target && (
        <ProposeModal
          target={target}
          business={byId.get(target.business_id)}
          myProducts={myProducts.filter((p) => p.quantity > 0)}
          onClose={() => setTarget(null)}
          onDone={() => {
            setTarget(null);
            notify("Proposition envoyée !");
            data.reload();
          }}
          notify={notify}
        />
      )}
    </div>
  );
}
