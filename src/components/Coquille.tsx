"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { enregistrerParametres, lireParametres, listerClasses, type ClasseResume } from "@/lib/data";
import { supabase } from "@/lib/supabase/client";
import type { Parametres } from "@/lib/types";
import { useToast } from "./Toast";

export type EtatSauvegarde = "ok" | "encours" | "erreur";

type Ctx = {
  classes: ClasseResume[] | null;
  recharger: () => Promise<void>;
  params: Parametres;
  setEtat: (e: EtatSauvegarde) => void;
};
const CoquilleCtx = createContext<Ctx>({ classes: null, recharger: async () => {}, params: { ecole: "", enseignant: "" }, setEtat: () => {} });
export const useCoquille = () => useContext(CoquilleCtx);

export const CLE_DERNIERE = "cahier:derniere-classe";

export function Coquille({ children }: { children: React.ReactNode }) {
  const toast = useToast();
  const router = useRouter();
  const chemin = usePathname();
  const [classes, setClasses] = useState<ClasseResume[] | null>(null);
  const [params, setParams] = useState<Parametres>({ ecole: "", enseignant: "" });
  const [etat, setEtat] = useState<EtatSauvegarde>("ok");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const recharger = useCallback(async () => {
    try {
      setClasses(await listerClasses());
    } catch {
      toast("Impossible de charger vos classes. Vérifiez la connexion internet.", true);
    }
  }, [toast]);

  useEffect(() => {
    let actif = true;
    Promise.all([listerClasses(), lireParametres()])
      .then(([c, p]) => {
        if (!actif) return;
        setClasses(c);
        setParams(p);
      })
      .catch(() => toast("Impossible de charger vos classes. Vérifiez la connexion internet.", true));
    return () => {
      actif = false;
    };
  }, [toast]);

  function changer(champ: keyof Parametres, v: string) {
    const p = { ...params, [champ]: v };
    setParams(p);
    setEtat("encours");
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      enregistrerParametres(p)
        .then(() => setEtat("ok"))
        .catch(() => setEtat("erreur"));
    }, 600);
  }

  async function quitter() {
    await supabase().auth.signOut();
    localStorage.removeItem(CLE_DERNIERE);
    router.replace("/login");
    router.refresh();
  }

  const statut = {
    ok: { txt: "Tout est enregistré", c: "bg-emerald-500" },
    encours: { txt: "Enregistrement…", c: "bg-amber-400" },
    erreur: { txt: "Pas d'internet, nouvel essai…", c: "bg-marge" },
  }[etat];

  return (
    <CoquilleCtx.Provider value={{ classes, recharger, params, setEtat }}>
      <div className="min-h-screen lg:grid lg:grid-cols-[260px_1fr]">
        <aside className="flex flex-col border-b border-trait bg-white lg:sticky lg:top-0 lg:h-screen lg:border-b-0 lg:border-r print:hidden">
          <div className="flex items-center justify-between gap-3 px-5 pb-3 pt-5">
            <Link href="/" className="border-l-[3px] border-marge pl-3 text-xl font-bold leading-tight">
              Cahier de notes
            </Link>
            <span className="flex items-center gap-2 text-sm text-crayon lg:hidden">
              <span className={`size-2 rounded-full ${statut.c}`} />
              {statut.txt}
            </span>
          </div>

          <nav aria-label="Mes classes" className="flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-1 lg:flex-col lg:overflow-y-auto">
            <p className="hidden px-2 pb-1 pt-3 text-sm text-crayon lg:block">Mes classes</p>
            {classes?.map((c) => {
              const actif = chemin.startsWith(`/classes/${c.id}`);
              return (
                <Link
                  key={c.id}
                  href={`/classes/${c.id}`}
                  aria-current={actif ? "page" : undefined}
                  className={`flex shrink-0 items-baseline justify-between gap-3 rounded-md px-3 py-2.5 ${
                    actif ? "bg-bic-l text-bic" : "hover:bg-fond"
                  }`}
                >
                  <span className="font-bold">{c.nom}</span>
                  <span className={`text-sm ${actif ? "text-bic" : "text-crayon"}`}>{c.nb_eleves} élèves</span>
                </Link>
              );
            })}
            <Link
              href="/classes/nouvelle"
              aria-current={chemin === "/classes/nouvelle" ? "page" : undefined}
              className={`shrink-0 rounded-md px-3 py-2.5 font-bold text-bic hover:bg-bic-l ${chemin === "/classes/nouvelle" ? "bg-bic-l" : ""}`}
            >
              + Nouvelle classe
            </Link>
          </nav>

          <div className="hidden border-t border-trait px-5 py-4 lg:block">
            <label className="block text-sm text-crayon" htmlFor="ecole">École</label>
            <input id="ecole" className="champ mb-3 mt-1 !min-h-10 text-[.95rem]" value={params.ecole} onChange={(e) => changer("ecole", e.target.value)} placeholder="Nom de l'école" />
            <label className="block text-sm text-crayon" htmlFor="ens">Enseignant(e)</label>
            <input id="ens" className="champ mt-1 !min-h-10 text-[.95rem]" value={params.enseignant} onChange={(e) => changer("enseignant", e.target.value)} placeholder="Votre nom" />
            <p className="aide mt-2 !text-[.82rem]">Imprimés en haut des tableaux.</p>
            <div className="mt-4 flex items-center justify-between text-sm">
              <span className="flex items-center gap-2 text-crayon">
                <span className={`size-2 rounded-full ${statut.c}`} />
                {statut.txt}
              </span>
              <button onClick={quitter} className="text-crayon underline underline-offset-2 hover:text-encre">
                Quitter
              </button>
            </div>
          </div>
        </aside>

        <main className="min-w-0 px-4 py-5 sm:px-7 sm:py-7">{children}</main>
      </div>
    </CoquilleCtx.Provider>
  );
}

export function Chargement({ texte = "Chargement…" }: { texte?: string }) {
  return (
    <div className="grid min-h-[50vh] place-items-center text-crayon">
      <div className="flex flex-col items-center gap-3">
        <span className="size-8 animate-spin rounded-full border-[3px] border-bic-l border-t-bic" />
        <span className="font-bold">{texte}</span>
      </div>
    </div>
  );
}
