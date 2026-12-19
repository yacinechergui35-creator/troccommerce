"use client";

import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { isConfigured, supabase } from "@/lib/supabase";
import AuthScreen, { NewPasswordScreen } from "./AuthScreen";
import Shell from "./Shell";
import { SwapIcon } from "./Icons";

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(() => !isConfigured());
  const [recovering, setRecovering] = useState(false);

  useEffect(() => {
    if (!isConfigured()) return;
    const sb = supabase();
    sb.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setReady(true);
    });
    const { data: sub } = sb.auth.onAuthStateChange((event, s) => {
      if (event === "PASSWORD_RECOVERY") setRecovering(true);
      setSession(s);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  if (!ready) return <Splash />;
  if (!isConfigured()) return <NotConfigured />;
  if (recovering && session) return <NewPasswordScreen onDone={() => setRecovering(false)} />;
  if (!session) return <AuthScreen />;
  return <Shell userId={session.user.id} />;
}

function Splash() {
  return (
    <div className="min-h-dvh grid place-items-center">
      <div className="flex items-center gap-2 text-muted animate-pulse">
        <span className="grid place-items-center size-9 rounded-lg bg-ink text-white"><SwapIcon /></span>
        Chargement…
      </div>
    </div>
  );
}

function NotConfigured() {
  return (
    <div className="min-h-dvh grid place-items-center p-6">
      <div className="card max-w-md p-6 space-y-3">
        <h1 className="font-serif text-xl font-semibold">Configuration Supabase manquante</h1>
        <p className="text-sm text-muted">
          Ajoutez <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code> et{" "}
          <code className="font-mono">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> dans <code className="font-mono">.env.local</code>{" "}
          (ou dans les variables d&apos;environnement Vercel), puis relancez l&apos;application. Voir le README.
        </p>
      </div>
    </div>
  );
}
