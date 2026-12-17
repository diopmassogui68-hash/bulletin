"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase/client";

const ERREURS: Record<string, string> = {
  "Invalid login credentials": "Email ou mot de passe incorrect.",
  "Email not confirmed": "Ce compte n'est pas encore confirmé : ouvrez l'email reçu et cliquez sur le lien.",
  "User already registered": "Ce compte existe déjà. Choisissez « J'ai déjà un compte ».",
};

export default function Connexion() {
  const router = useRouter();
  const [mode, setMode] = useState<"connexion" | "inscription">("connexion");
  const [email, setEmail] = useState("");
  const [mdp, setMdp] = useState("");
  const [voir, setVoir] = useState(false);
  const [msg, setMsg] = useState<{ txt: string; ok?: boolean } | null>(null);
  const [attente, setAttente] = useState(false);

  async function valider(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    if (mdp.length < 6) return setMsg({ txt: "Le mot de passe doit contenir au moins 6 caractères." });
    setAttente(true);
    const sb = supabase();
    const { data, error } =
      mode === "connexion"
        ? await sb.auth.signInWithPassword({ email: email.trim(), password: mdp })
        : await sb.auth.signUp({ email: email.trim(), password: mdp });
    setAttente(false);
    if (error) return setMsg({ txt: ERREURS[error.message] ?? error.message });
    if (!data.session) {
      return setMsg({ ok: true, txt: "Compte créé. Ouvrez l'email reçu, cliquez sur le lien de confirmation, puis revenez ici pour entrer." });
    }
    router.replace("/");
    router.refresh();
  }

  return (
    <main className="grid min-h-screen place-items-center p-5">
      <div className="w-full max-w-md rounded-md border-[1.5px] border-trait bg-white">
        <div className="border-l-[3px] border-marge px-8 pb-8 pt-9">
          <h1 className="text-3xl font-bold">Cahier de notes</h1>
          <p className="aide mt-1">Les notes, les moyennes et le classement de votre classe.</p>

          <div className="choix mt-6 !flex w-full">
            <button type="button" className="flex-1" aria-pressed={mode === "connexion"} onClick={() => { setMode("connexion"); setMsg(null); }}>
              J&apos;ai déjà un compte
            </button>
            <button type="button" className="flex-1" aria-pressed={mode === "inscription"} onClick={() => { setMode("inscription"); setMsg(null); }}>
              Nouveau compte
            </button>
          </div>

          <form onSubmit={valider}>
            <label className="etiquette" htmlFor="email">Adresse email</label>
            <input id="email" className="champ" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="exemple@gmail.com" />
            <label className="etiquette" htmlFor="mdp">Mot de passe</label>
            <div className="relative">
              <input id="mdp" className="champ pr-24" type={voir ? "text" : "password"} required autoComplete={mode === "connexion" ? "current-password" : "new-password"} value={mdp} onChange={(e) => setMdp(e.target.value)} />
              <button type="button" onClick={() => setVoir(!voir)} className="absolute right-2 top-1/2 -translate-y-1/2 rounded px-2.5 py-1 text-sm font-bold text-bic hover:bg-bic-l">
                {voir ? "Cacher" : "Afficher"}
              </button>
            </div>

            {msg && (
              <p role="alert" className={`mt-4 rounded-md px-3 py-2.5 text-[.95rem] font-bold ${msg.ok ? "bg-bic-l text-bic" : "bg-marge-l text-marge"}`}>
                {msg.txt}
              </p>
            )}

            <button className="btn btn-pri btn-grand mt-6 w-full" disabled={attente}>
              {attente ? "Un instant…" : mode === "connexion" ? "Ouvrir mon cahier" : "Créer mon compte"}
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}
