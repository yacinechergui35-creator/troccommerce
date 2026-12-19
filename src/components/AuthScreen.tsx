"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { BUSINESS_EMOJIS } from "@/lib/types";
import { SwapIcon } from "./Icons";

type Mode = "login" | "signup" | "reset";

const KINDS = ["Épicerie", "Fleuriste", "Café", "Boulangerie", "Fromagerie", "Caviste", "Restaurant", "Autre commerce"];

function frError(msg: string) {
  if (/invalid login/i.test(msg)) return "Email ou mot de passe incorrect.";
  if (/email not confirmed/i.test(msg)) return "Confirmez d'abord votre email (lien envoyé à l'inscription).";
  if (/already registered/i.test(msg)) return "Un compte existe déjà avec cet email.";
  if (/at least 6/i.test(msg)) return "Le mot de passe doit faire au moins 6 caractères.";
  if (/rate limit/i.test(msg)) return "Trop de tentatives, réessayez dans quelques minutes.";
  return msg;
}

export default function AuthScreen() {
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [emoji, setEmoji] = useState(BUSINESS_EMOJIS[0]);
  const [kind, setKind] = useState(KINDS[0]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setInfo(null);
    const sb = supabase();
    const redirect = typeof window !== "undefined" ? window.location.origin : undefined;
    try {
      if (mode === "login") {
        const { error } = await sb.auth.signInWithPassword({ email, password });
        if (error) throw error;
      } else if (mode === "signup") {
        if (businessName.trim().length < 2) throw new Error("Indiquez le nom de votre commerce.");
        const { data, error } = await sb.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: redirect, data: { business_name: businessName.trim(), emoji, kind } },
        });
        if (error) throw error;
        if (!data.session) setInfo("Compte créé ! Cliquez sur le lien reçu par email pour l'activer.");
      } else {
        const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: redirect });
        if (error) throw error;
        setInfo("Si un compte existe, un email de réinitialisation vient d'être envoyé.");
      }
    } catch (err) {
      setError(frError(err instanceof Error ? err.message : String(err)));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-dvh flex flex-col items-center justify-center px-5 py-10">
      <div className="flex items-center gap-2.5 mb-2">
        <span className="grid place-items-center size-11 rounded-xl bg-ink text-white"><SwapIcon size={20} /></span>
        <span className="text-2xl font-bold tracking-tight">Troc<span className="text-forest">Commerce</span></span>
      </div>
      <p className="text-muted text-sm mb-7 text-center max-w-xs">
        Échangez vos produits avec les commerces de votre quartier, sans argent.
      </p>

      <form onSubmit={submit} className="card w-full max-w-sm p-5 space-y-3.5">
        <h1 className="font-serif text-xl font-semibold">
          {mode === "login" ? "Connexion" : mode === "signup" ? "Créer un compte commerce" : "Mot de passe oublié"}
        </h1>

        {mode === "signup" && (
          <>
            <div>
              <label className="label-mono">Votre commerce</label>
              <div className="flex gap-2 mt-1">
                <select className="field w-16 text-xl px-2" value={emoji} onChange={(e) => setEmoji(e.target.value)} aria-label="Emoji du commerce">
                  {BUSINESS_EMOJIS.map((e) => <option key={e}>{e}</option>)}
                </select>
                <input className="field" placeholder="Épicerie Bontemps" value={businessName} onChange={(e) => setBusinessName(e.target.value)} required />
              </div>
            </div>
            <div>
              <label className="label-mono">Type</label>
              <select className="field mt-1" value={kind} onChange={(e) => setKind(e.target.value)}>
                {KINDS.map((k) => <option key={k}>{k}</option>)}
              </select>
            </div>
          </>
        )}

        <div>
          <label className="label-mono">Email</label>
          <input className="field mt-1" type="email" autoComplete="email" placeholder="contact@moncommerce.fr" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </div>
        {mode !== "reset" && (
          <div>
            <label className="label-mono">Mot de passe</label>
            <input className="field mt-1" type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} required />
          </div>
        )}

        {error && <p className="text-sm text-danger">{error}</p>}
        {info && <p className="text-sm text-forest bg-forest/10 rounded-lg p-2.5">{info}</p>}

        <button className="btn btn-primary w-full py-2.5" disabled={busy}>
          {busy ? "Un instant…" : mode === "login" ? "Se connecter" : mode === "signup" ? "Créer mon compte" : "Envoyer le lien"}
        </button>

        <div className="flex justify-between text-sm pt-1">
          {mode === "login" ? (
            <>
              <button type="button" className="text-forest font-medium" onClick={() => setMode("signup")}>Créer un compte</button>
              <button type="button" className="text-muted" onClick={() => setMode("reset")}>Mot de passe oublié ?</button>
            </>
          ) : (
            <button type="button" className="text-forest font-medium" onClick={() => setMode("login")}>← J&apos;ai déjà un compte</button>
          )}
        </div>
      </form>
    </div>
  );
}

export function NewPasswordScreen({ onDone }: { onDone: () => void }) {
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase().auth.updateUser({ password });
    setBusy(false);
    if (error) setError(frError(error.message));
    else onDone();
  }

  return (
    <div className="min-h-dvh grid place-items-center px-5">
      <form onSubmit={submit} className="card w-full max-w-sm p-5 space-y-3.5">
        <h1 className="font-serif text-xl font-semibold">Nouveau mot de passe</h1>
        <input className="field" type="password" minLength={6} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        {error && <p className="text-sm text-danger">{error}</p>}
        <button className="btn btn-primary w-full" disabled={busy}>Enregistrer</button>
      </form>
    </div>
  );
}
