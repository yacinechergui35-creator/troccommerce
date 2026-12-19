"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import type { Business, Exchange, Message, Product } from "@/lib/types";

export function useTroc(userId: string) {
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [exchanges, setExchanges] = useState<Exchange[]>([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const load = useCallback(async () => {
    const sb = supabase();
    const [b, p, e, m] = await Promise.all([
      sb.from("businesses").select("id,name,emoji,kind").order("name"),
      sb.from("products").select("*").order("created_at", { ascending: true }),
      sb.from("exchanges").select("*").order("created_at", { ascending: false }),
      sb.from("messages").select("id", { count: "exact", head: true }).eq("recipient_id", userId).is("read_at", null),
    ]);
    const err = b.error ?? p.error ?? e.error;
    if (err) setError(err.message);
    else setError(null);
    setBusinesses((b.data as Business[]) ?? []);
    setProducts((p.data as Product[]) ?? []);
    setExchanges((e.data as Exchange[]) ?? []);
    setUnread(m.count ?? 0);
    setLoading(false);
  }, [userId]);

  // Regroupe les rafales d'événements temps réel en un seul rechargement.
  const scheduleReload = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(load, 150);
  }, [load]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- chargement initial depuis Supabase
    load();
    const sb = supabase();
    const ch = sb
      .channel(`troc-${userId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "products" }, scheduleReload)
      .on("postgres_changes", { event: "*", schema: "public", table: "exchanges" }, scheduleReload)
      .on("postgres_changes", { event: "*", schema: "public", table: "businesses" }, scheduleReload)
      .on("postgres_changes", { event: "*", schema: "public", table: "messages" }, (payload) => {
        const m = (payload.new ?? payload.old) as Partial<Message>;
        if (m.recipient_id === userId) scheduleReload();
      })
      .subscribe();
    return () => {
      sb.removeChannel(ch);
      if (timer.current) clearTimeout(timer.current);
    };
  }, [userId, load, scheduleReload]);

  return { businesses, products, exchanges, unread, loading, error, reload: load };
}
