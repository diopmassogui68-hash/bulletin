"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { calcPeriode, perLabel } from "@/lib/calculs";
import { chargerClasse } from "@/lib/data";
import { imprimerFeuilles } from "@/lib/export";
import type { ClasseComplete } from "@/lib/types";
import { Bulletin, type EnTeteBulletin } from "./Bulletin";
import { periodeEnCours } from "./ClasseVue";
import { Chargement } from "./Coquille";
import { ListeResultats } from "./ListeResultats";
import { useToast } from "./Toast";

const CLE_ENTETE = "cahier:entete-bulletin-v2";
const ENTETE_DEFAUT: EnTeteBulletin = { ief: "THIÈS – VILLE", ecole: "PARCELLES ASSAINIES 2" };

function lireEntete(): EnTeteBulletin {
  try {
    const e = JSON.parse(localStorage.getItem(CLE_ENTETE) ?? "null") as EnTeteBulletin | null;
    if (e) return e;
  } catch {}
  return ENTETE_DEFAUT;
}

export function BulletinsVue() {
  const { id } = useParams<{ id: string }>();
  const recherche = useSearchParams();
  const router = useRouter();
  const toast = useToast();
  const [d, setD] = useState<ClasseComplete | null>(null);
  const [p, setP] = useState(0);
  const [enteteSaisi, setEntete] = useState<EnTeteBulletin | null>(null);
  const feuilles = useRef<HTMLDivElement>(null);
  const liste = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let actif = true;
    chargerClasse(id)
      .then((r) => {
        if (!actif) return;
        if (!r) return router.replace("/");
        setD(r);
        const demande = Number(recherche.get("p"));
        setP(Number.isInteger(demande) && demande >= 0 && demande < r.classe.periodes && recherche.has("p") ? demande : periodeEnCours(r));
      })
      .catch(() => toast("Impossible d'ouvrir la classe. Vérifiez la connexion internet.", true));
    return () => {
      actif = false;
    };
  }, [id, recherche, router, toast]);

  function changerEntete(champ: keyof EnTeteBulletin, valeur: string) {
    setEntete((old) => {
      const e = { ...(old ?? lireEntete()), [champ]: valeur.toUpperCase() };
      localStorage.setItem(CLE_ENTETE, JSON.stringify(e));
      return e;
    });
  }

  const seuleListe = recherche.has("liste");

  if (!d) return <Chargement texte="Préparation des bulletins…" />;
  // Lu seulement une fois la classe chargée, donc toujours dans le navigateur.
  const entete = enteteSaisi ?? lireEntete();

  const c = d.classe;
  const lignes = calcPeriode(c, d.matieres, d.eleves, d.notes, p);
  const incomplets = lignes.filter((l) => l.manque > 0).length;

  const imprimer = (eleveId?: string) => {
    const toutes = [...(feuilles.current?.querySelectorAll(".bul-page") ?? [])];
    const choisies = eleveId ? toutes.filter((f) => f.getAttribute("data-eleve") === eleveId) : toutes;
    if (choisies.length) imprimerFeuilles(choisies);
  };

  const imprimerListe = () => {
    const f = liste.current?.querySelector(".liste-page");
    if (f) imprimerFeuilles([f]);
  };

  return (
    <div className="mx-auto max-w-[1400px]">
      <header className="mb-3 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <div className="flex flex-wrap items-baseline gap-x-4">
          <h1 className="text-[1.75rem] font-bold leading-tight">{seuleListe ? "Liste des résultats" : "Bulletins"} de {c.nom}</h1>
          <p className="text-crayon">
            {seuleListe ? `${d.eleves.length} élèves : total, moyenne et rang` : `${d.eleves.length} élèves, une feuille A4 par élève`}
          </p>
        </div>
        <Link href={`/classes/${c.id}`} className="lien">
          Retour aux notes
        </Link>
      </header>

      <div className="sticky top-0 z-10 -mx-1 mb-4 flex flex-wrap items-end justify-between gap-3 border-b-[1.5px] border-trait bg-fond px-1 pb-3 pt-1">
        <div className="flex flex-wrap items-end gap-3">
          <div className="choix" role="group" aria-label="Période">
            {Array.from({ length: c.periodes }, (_, i) => (
              <button key={i} aria-pressed={p === i} onClick={() => setP(i)}>
                {perLabel(c, i)}
              </button>
            ))}
          </div>
          <label className="block">
            <span className="etiquette">IEF</span>
            <input className="champ w-44" value={entete.ief} onChange={(e) => changerEntete("ief", e.target.value)} />
          </label>
          <label className="block">
            <span className="etiquette">École</span>
            <input className="champ w-60" value={entete.ecole} onChange={(e) => changerEntete("ecole", e.target.value)} />
          </label>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            className={`btn btn-grand${seuleListe ? " btn-pri" : ""}`}
            onClick={imprimerListe}
            disabled={!d.eleves.length}
          >
            Imprimer la liste
          </button>
          {!seuleListe && (
            <button className="btn btn-pri btn-grand" onClick={() => imprimer()} disabled={!d.eleves.length}>
              Imprimer les {d.eleves.length} bulletins
            </button>
          )}
        </div>
      </div>

      {incomplets > 0 && (
        <p className="aide mb-3">
          {incomplets === d.eleves.length
            ? `Aucune note n'est encore complète pour le ${perLabel(c, p)}.`
            : `${incomplets} élève${incomplets > 1 ? "s ont" : " a"} des notes manquantes : leur bulletin aura des cases vides.`}{" "}
          Pour enregistrer en PDF, choisissez « Enregistrer au format PDF » dans la fenêtre d&apos;impression.
        </p>
      )}

      {d.eleves.length > 0 && (
        <div className="bul-apercu overflow-x-auto pb-0">
          <section className="flex flex-col items-end gap-1.5">
            <button className="lien text-sm" onClick={imprimerListe}>
              Imprimer la liste des résultats
            </button>
            <div ref={liste} className="contents">
              <ListeResultats classe={c} matieres={d.matieres} p={p} lignes={lignes} entete={entete} />
            </div>
          </section>
        </div>
      )}

      <div ref={feuilles} className={`bul-apercu overflow-x-auto${seuleListe ? " hidden" : ""}`}>
        {lignes.map((l) => (
          <section key={l.e.id} className="flex flex-col items-end gap-1.5">
            <button className="lien text-sm" onClick={() => imprimer(l.e.id)}>
              Imprimer le bulletin de {l.e.nom}
            </button>
            <Bulletin
                classe={c}
                matieres={d.matieres}
                notes={d.notes}
                p={p}
                ligne={l}
                effectif={d.eleves.length}
              entete={entete}
            />
          </section>
        ))}
      </div>
    </div>
  );
}
