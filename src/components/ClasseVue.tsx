"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  apprec,
  calcAnnuel,
  calcPeriode,
  fmt,
  fmtTotal,
  getNote,
  parRang,
  perLabel,
  stats,
  type Stats,
} from "@/lib/calculs";
import { chargerClasse, enregistrerNote } from "@/lib/data";
import { construireTableau, exporterCSV, exporterExcel, imprimer } from "@/lib/export";
import type { ClasseComplete, NotesMap } from "@/lib/types";
import { CLE_DERNIERE, Chargement, useCoquille } from "./Coquille";
import { useToast } from "./Toast";

type Vue = number | "annee";
type EnAttente = { p: number; e: string; m: string; v: number | null };

const nb = (n: number) => String(n).replace(".", ",");
const rangCourt = (r: { rang: number | null; ex: boolean }) =>
  r.rang == null ? "" : `${r.rang === 1 ? "1er" : `${r.rang}e`}${r.ex ? " ex" : ""}`;

/** Dernière période qui contient au moins une note : c'est là qu'on travaille en ce moment. */
export function periodeEnCours(d: ClasseComplete) {
  for (let p = d.classe.periodes - 1; p > 0; p--) {
    if (Object.values(d.notes[p] ?? {}).some((x) => Object.keys(x).length)) return p;
  }
  return 0;
}

export function ClasseVue() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();
  const { setEtat, params } = useCoquille();
  const [d, setD] = useState<ClasseComplete | null>(null);
  const [vue, setVue] = useState<Vue>(0);
  const [ordreRang, setOrdreRang] = useState<string[] | null>(null);

  /* ---------- Chargement ---------- */
  useEffect(() => {
    let actif = true;
    chargerClasse(id)
      .then((r) => {
        if (!actif) return;
        if (!r) {
          localStorage.removeItem(CLE_DERNIERE);
          router.replace("/");
          return;
        }
        localStorage.setItem(CLE_DERNIERE, id);
        setD(r);
        setVue(periodeEnCours(r));
      })
      .catch(() => toast("Impossible d'ouvrir la classe. Vérifiez la connexion internet.", true));
    return () => {
      actif = false;
    };
  }, [id, router, toast]);

  /* ---------- Sauvegarde automatique (regroupée, nouvel essai si internet coupe) ---------- */
  const attente = useRef(new Map<string, EnAttente>());
  const minuteur = useRef<ReturnType<typeof setTimeout>>(undefined);

  const vider = useCallback(async () => {
    const envoyer = async (): Promise<void> => {
      const lot = [...attente.current.entries()];
      if (!lot.length) return;
      attente.current.clear();
      try {
        await Promise.all(lot.map(([, n]) => enregistrerNote(id, n.p, n.e, n.m, n.v)));
        if (!attente.current.size) setEtat("ok");
      } catch {
        for (const [k, n] of lot) if (!attente.current.has(k)) attente.current.set(k, n);
        setEtat("erreur");
        clearTimeout(minuteur.current);
        minuteur.current = setTimeout(envoyer, 4000);
      }
    };
    await envoyer();
  }, [id, setEtat]);

  useEffect(() => {
    const avertir = (e: BeforeUnloadEvent) => {
      if (attente.current.size) e.preventDefault();
    };
    window.addEventListener("beforeunload", avertir);
    return () => {
      window.removeEventListener("beforeunload", avertir);
      clearTimeout(minuteur.current);
      void vider();
    };
  }, [vider]);

  function noter(p: number, e: string, m: string, v: number | null) {
    setD((old) => {
      if (!old) return old;
      const notes: NotesMap = { ...old.notes, [p]: { ...old.notes[p], [e]: { ...old.notes[p]?.[e] } } };
      if (v == null) delete notes[p][e][m];
      else notes[p][e][m] = v;
      return { ...old, notes };
    });
    attente.current.set(`${p}|${e}|${m}`, { p, e, m, v });
    setEtat("encours");
    clearTimeout(minuteur.current);
    minuteur.current = setTimeout(vider, 500);
  }

  if (!d) return <Chargement texte="Ouverture de la classe…" />;

  const c = d.classe;
  const v: Vue = vue === "annee" || vue < c.periodes ? vue : 0;
  const vide = !d.eleves.length || !d.matieres.length;

  function changerVue(nv: Vue) {
    setVue(nv);
    setOrdreRang(null);
  }

  // Tri par rang : l'ordre est figé au moment du clic pour que les lignes ne sautent pas pendant la saisie.
  function trierParRang(oui: boolean) {
    if (!oui) return setOrdreRang(null);
    const lignes = v === "annee" ? calcAnnuel(c, d!.matieres, d!.eleves, d!.notes) : calcPeriode(c, d!.matieres, d!.eleves, d!.notes, v);
    setOrdreRang([...lignes].sort(parRang).map((l) => l.e.id));
  }

  const exporter = (format: "imprimer" | "excel" | "csv") => {
    const t = construireTableau(d, v === "annee" ? null : v, params);
    if (format === "imprimer") return imprimer(t, params.ecole);
    if (format === "excel") exporterExcel(t);
    else exporterCSV(t);
    toast(format === "excel" ? "Fichier Excel téléchargé" : "Fichier CSV téléchargé");
  };

  return (
    <div className="mx-auto flex max-w-[1400px] flex-col lg:h-[calc(100vh-3.5rem)]">
      <header className="mb-3 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <div className="flex flex-wrap items-baseline gap-x-4">
          <h1 className="text-[1.75rem] font-bold leading-tight">{c.nom}</h1>
          <p className="text-crayon">
            Année {c.annee}, {d.eleves.length} élèves, moyenne sur {c.base}
          </p>
        </div>
        <Link href={`/classes/${c.id}/modifier`} className="lien">
          Modifier la classe, les matières ou les élèves
        </Link>
      </header>

      {vide ? (
        <div className="rounded-md border-[1.5px] border-trait bg-white p-8">
          <p className="text-lg">
            {!d.eleves.length ? "Cette classe n'a pas encore d'élèves." : "Cette classe n'a pas encore de matières."}
          </p>
          <Link href={`/classes/${c.id}/modifier`} className="btn btn-pri btn-grand mt-5">
            {!d.eleves.length ? "Ajouter les élèves" : "Ajouter les matières"}
          </Link>
        </div>
      ) : (
        <>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <div className="choix" role="group" aria-label="Période">
              {Array.from({ length: c.periodes }, (_, i) => (
                <button key={i} aria-pressed={v === i} onClick={() => changerVue(i)}>
                  {perLabel(c, i)}
                </button>
              ))}
              <button aria-pressed={v === "annee"} onClick={() => changerVue("annee")}>
                Moyenne annuelle
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link href={`/classes/${c.id}/bulletins${v === "annee" ? "" : `?p=${v}`}`} className="btn btn-pri">
                Bulletins
              </Link>
              <Link href={`/classes/${c.id}/bulletins?${v === "annee" ? "" : `p=${v}&`}liste`} className="btn">
                Liste
              </Link>
              <button className="btn" onClick={() => exporter("imprimer")}>Imprimer</button>
              <button className="btn" onClick={() => exporter("excel")}>Excel</button>
              <button className="btn" onClick={() => exporter("csv")}>CSV</button>
            </div>
          </div>

          {v === "annee" ? (
            <RegistreAnnuel d={d} ordre={ordreRang} trier={trierParRang} />
          ) : (
            <Registre key={v} d={d} p={v} ordre={ordreRang} trier={trierParRang} onNote={noter} />
          )}
        </>
      )}
    </div>
  );
}

/* ====================== Recherche, filtres, tri ====================== */
type Filtre = "tous" | "sous" | "manque";
type LigneBase = { e: { id: string; nom: string }; moy: number | null; manque: number };

const sansAccent = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

function useAffichage<T extends LigneBase>(calc: T[], ordre: string[] | null, base: number) {
  const [recherche, setRecherche] = useState("");
  const [filtre, setFiltre] = useState<Filtre>("tous");

  const compte = useMemo(
    () => ({
      tous: calc.length,
      sous: calc.filter((l) => l.moy != null && l.moy < base / 2).length,
      manque: calc.filter((l) => l.manque > 0).length,
    }),
    [calc, base],
  );

  const lignes = useMemo(() => {
    let r = calc;
    if (filtre === "sous") r = r.filter((l) => l.moy != null && l.moy < base / 2);
    if (filtre === "manque") r = r.filter((l) => l.manque > 0);
    const q = sansAccent(recherche.trim());
    if (q) r = r.filter((l) => sansAccent(l.e.nom).includes(q));
    if (ordre) {
      const pos = new Map(ordre.map((id, i) => [id, i]));
      r = [...r].sort((a, b) => (pos.get(a.e.id) ?? 1e9) - (pos.get(b.e.id) ?? 1e9));
    }
    return r;
  }, [calc, filtre, recherche, ordre, base]);

  return { lignes, recherche, setRecherche, filtre, setFiltre, compte };
}

function Outils({
  a,
  ordre,
  trier,
  libelleManque,
}: {
  a: ReturnType<typeof useAffichage>;
  ordre: string[] | null;
  trier: (oui: boolean) => void;
  libelleManque: string;
}) {
  const filtres: [Filtre, string][] = [
    ["tous", `Tous (${a.compte.tous})`],
    ["sous", `Sous la moyenne (${a.compte.sous})`],
    ["manque", `${libelleManque} (${a.compte.manque})`],
  ];
  return (
    <div className="mb-3 flex flex-wrap items-center gap-2">
      <div className="relative w-full sm:w-56">
        <input
          type="search"
          className="champ !min-h-11"
          placeholder="Chercher un élève"
          aria-label="Chercher un élève"
          value={a.recherche}
          onChange={(e) => a.setRecherche(e.target.value)}
        />
      </div>
      <div className="choix" role="group" aria-label="Afficher">
        {filtres.map(([k, t]) => (
          <button key={k} aria-pressed={a.filtre === k} onClick={() => a.setFiltre(k)}>{t}</button>
        ))}
      </div>
      <button
        className={`btn sm:ml-auto ${ordre ? "!border-encre !bg-encre !text-white" : ""}`}
        aria-pressed={!!ordre}
        onClick={() => trier(!ordre)}
        title={ordre ? "Revenir à l'ordre de la liste" : "Mettre le 1er en haut"}
      >
        {ordre ? "Classé par rang ✓" : "Classer par rang"}
      </button>
    </div>
  );
}

function AucunResultat({ a }: { a: ReturnType<typeof useAffichage> }) {
  return (
    <tr>
      <td colSpan={99} className="!h-28 text-crayon">
        {a.recherche ? `Aucun élève ne correspond à « ${a.recherche} ». ` : "Aucun élève dans cette liste. "}
        <button className="lien" onClick={() => { a.setRecherche(""); a.setFiltre("tous"); }}>Afficher tous les élèves</button>
      </td>
    </tr>
  );
}

/* ====================== Registre d'une période ====================== */
function Registre({
  d,
  p,
  ordre,
  trier,
  onNote,
}: {
  d: ClasseComplete;
  p: number;
  ordre: string[] | null;
  trier: (oui: boolean) => void;
  onNote: (p: number, e: string, m: string, v: number | null) => void;
}) {
  const toast = useToast();
  const { classe: c, matieres, eleves, notes } = d;
  const [erreurs, setErreurs] = useState<Record<string, boolean>>({});
  const tip = useRef<ReturnType<typeof setTimeout>>(undefined);

  const calc = useMemo(() => calcPeriode(c, matieres, eleves, notes, p), [c, matieres, eleves, notes, p]);
  const a = useAffichage(calc, ordre, c.base);
  const lignes = a.lignes;
  const totMax = matieres.reduce((s, m) => s + m.bareme, 0);
  const saisies = calc.reduce((s, r) => s + r.n, 0);

  function changer(inp: HTMLInputElement, eId: string, mIdx: number) {
    const m = matieres[mIdx];
    const brut = inp.value.trim().replace(",", ".");
    let val: number | null = null;
    let mauvais = false;
    if (brut !== "") {
      val = Number(brut);
      if (!Number.isFinite(val) || val < 0 || val > m.bareme) {
        mauvais = true;
        val = null;
      }
    }
    setErreurs((x) => ({ ...x, [`${eId}|${m.id}`]: mauvais }));
    onNote(p, eId, m.id, val);
    clearTimeout(tip.current);
    if (mauvais) tip.current = setTimeout(() => toast(`${m.nom} est noté sur ${nb(m.bareme)} : cette note n'est pas possible.`, true), 350);
  }

  function clavier(e: React.KeyboardEvent<HTMLInputElement>, r: number, col: number) {
    const t = e.currentTarget;
    let tr = r,
      tc = col;
    if (e.key === "Enter" || e.key === "ArrowDown") {
      tr = r + 1;
      if (tr >= lignes.length && e.key === "Enter") {
        tr = 0;
        tc = col + 1 < matieres.length ? col + 1 : 0;
      }
    } else if (e.key === "ArrowUp") tr = r - 1;
    else if (e.key === "ArrowRight" && t.selectionStart === t.value.length) tc = col + 1;
    else if (e.key === "ArrowLeft" && t.selectionStart === 0) tc = col - 1;
    else return;
    const suivant = document.querySelector<HTMLInputElement>(`input.note[data-r="${tr}"][data-c="${tc}"]`);
    if (suivant) {
      e.preventDefault();
      suivant.focus();
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <Bandeau calc={calc} base={c.base} saisies={saisies} total={eleves.length * matieres.length} />
      <Outils a={a} ordre={ordre} trier={trier} libelleManque="Notes manquantes" />
      <div className="registre-cadre lg:!max-h-none lg:min-h-0 lg:flex-1">
        <table className="registre">
          <thead>
            <tr>
              <th className="eleve">Élève</th>
              {matieres.map((m) => (
                <th key={m.id} className="mat">
                  {m.nom}
                  <span className="bareme">sur {nb(m.bareme)}</span>
                </th>
              ))}
              <th className="sep">Total<span className="bareme">sur {nb(totMax)}</span></th>
              <th>Moyenne<span className="bareme">sur {c.base}</span></th>
              <th>Rang</th>
              <th className="!text-left">Appréciation</th>
            </tr>
          </thead>
          <tbody>
            {lignes.length === 0 && <AucunResultat a={a} />}
            {lignes.map((l, r) => {
              const ap = apprec(l.moy, c.base);
              return (
                <tr key={l.e.id}>
                  <td className="eleve">
                    <span className="num">{eleves.indexOf(l.e) + 1}</span>
                    {l.e.nom}
                  </td>
                  {matieres.map((m, k) => {
                    const val = getNote(notes, p, l.e.id, m.id);
                    return (
                      <td key={m.id}>
                        <input
                          className={`note ${erreurs[`${l.e.id}|${m.id}`] ? "err" : ""}`}
                          data-r={r}
                          data-c={k}
                          defaultValue={val == null ? "" : nb(val)}
                          placeholder=" "
                          inputMode="decimal"
                          autoComplete="off"
                          aria-label={`${l.e.nom}, ${m.nom}`}
                          onChange={(e) => changer(e.currentTarget, l.e.id, k)}
                          onKeyDown={(e) => clavier(e, r, k)}
                          onFocus={(e) => e.currentTarget.select()}
                        />
                      </td>
                    );
                  })}
                  <td className="calc sep text-crayon">{l.n ? fmtTotal(l.total) : ""}</td>
                  <td className={`calc moy ${l.moy != null && l.moy < c.base / 2 ? "sous" : ""}`}>{l.moy == null ? "" : fmt(l.moy)}</td>
                  <td className={`calc font-bold ${l.rang === 1 ? "rang-1" : ""}`}>{rangCourt(l)}</td>
                  <td className={`!text-left ${ap?.ton === "i" ? "text-marge" : "text-crayon"}`}>
                    {ap?.texte}
                    {l.manque > 0 && l.n > 0 && (
                      <span className="ml-2 text-xs text-marge">{l.manque} manquante{l.manque > 1 ? "s" : ""}</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ====================== Moyenne annuelle ====================== */
function RegistreAnnuel({ d, ordre, trier }: { d: ClasseComplete; ordre: string[] | null; trier: (oui: boolean) => void }) {
  const { classe: c, matieres, eleves, notes } = d;
  const calc = useMemo(() => calcAnnuel(c, matieres, eleves, notes), [c, matieres, eleves, notes]);
  const a = useAffichage(calc, ordre, c.base);
  const provisoire = calc.some((l) => l.moy != null && l.manque > 0);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <Bandeau
        calc={calc}
        base={c.base}
        note={provisoire ? `Provisoire : calculée sur les ${c.type_periode.toLowerCase()}s déjà notés.` : undefined}
      />
      <Outils a={a} ordre={ordre} trier={trier} libelleManque={`${c.type_periode}s manquants`} />
      <div className="registre-cadre lg:!max-h-none lg:min-h-0 lg:flex-1">
        <table className="registre">
          <thead>
            <tr>
              <th className="eleve">Élève</th>
              {Array.from({ length: c.periodes }, (_, i) => (
                <th key={i}>{perLabel(c, i)}</th>
              ))}
              <th className="sep">Moyenne annuelle<span className="bareme">sur {c.base}</span></th>
              <th>Rang</th>
              <th className="!text-left">Appréciation</th>
            </tr>
          </thead>
          <tbody>
            {a.lignes.length === 0 && <AucunResultat a={a} />}
            {a.lignes.map((l) => {
              const ap = apprec(l.moy, c.base);
              return (
                <tr key={l.e.id}>
                  <td className="eleve">
                    <span className="num">{eleves.indexOf(l.e) + 1}</span>
                    {l.e.nom}
                  </td>
                  {l.moys.map((m, i) => (
                    <td key={i} className={`calc ${m != null && m < c.base / 2 ? "sous" : ""}`}>{m == null ? "" : fmt(m)}</td>
                  ))}
                  <td className={`calc moy sep ${l.moy != null && l.moy < c.base / 2 ? "sous" : ""}`}>{l.moy == null ? "" : fmt(l.moy)}</td>
                  <td className={`calc font-bold ${l.rang === 1 ? "rang-1" : ""}`}>{rangCourt(l)}</td>
                  <td className={`!text-left ${ap?.ton === "i" ? "text-marge" : "text-crayon"}`}>{ap?.texte}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ====================== Bilan, toujours visible en haut ====================== */
function qui(calc: LigneBase[], val: number | null) {
  if (val == null) return "";
  const n = calc.filter((l) => l.moy === val);
  return n.length > 1 ? `${n[0].e.nom} et ${n.length - 1} autre${n.length > 2 ? "s" : ""}` : n[0]?.e.nom ?? "";
}

function Bandeau({
  calc,
  base,
  saisies,
  total,
  note,
}: {
  calc: LigneBase[];
  base: number;
  saisies?: number;
  total?: number;
  note?: string;
}) {
  const st: Stats = stats(calc, base);
  const sur = <span className="text-sm font-normal text-crayon"> /{base}</span>;
  return (
    <section aria-label="Bilan de la classe" className="mb-3 rounded-md border-[1.5px] border-trait bg-white">
      <dl className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 [&>div]:border-trait [&>div]:px-4 [&>div]:py-2 lg:[&>div+div]:border-l-[1.5px]">
        <div>
          <dt className="text-sm text-crayon">Moyenne de la classe</dt>
          <dd className="text-xl font-bold tabular-nums">{st.classes ? <>{fmt(st.moyC)}{sur}</> : "—"}</dd>
        </div>
        <div>
          <dt className="text-sm text-crayon">Ont la moyenne</dt>
          <dd className="text-xl font-bold tabular-nums">
            {st.classes ? (
              <>
                {st.reussi}
                <span className="text-sm font-normal text-crayon"> sur {st.classes} ({st.taux} %)</span>
              </>
            ) : "—"}
          </dd>
        </div>
        <div>
          <dt className="text-sm text-crayon">Plus forte moyenne</dt>
          <dd className="text-xl font-bold tabular-nums text-bic">{st.classes ? <>{fmt(st.max)}{sur}</> : "—"}</dd>
          <dd className="truncate text-[.82rem] leading-tight text-crayon">{qui(calc, st.max)}</dd>
        </div>
        <div>
          <dt className="text-sm text-crayon">Plus faible moyenne</dt>
          <dd className={`text-xl font-bold tabular-nums ${st.min != null && st.min < base / 2 ? "text-marge" : ""}`}>{st.classes ? <>{fmt(st.min)}{sur}</> : "—"}</dd>
          <dd className="truncate text-[.82rem] leading-tight text-crayon">{qui(calc, st.min)}</dd>
        </div>
        <div>
          {total != null && saisies != null ? (
            <>
              <dt className="text-sm text-crayon">Notes saisies</dt>
              <dd className="text-xl font-bold tabular-nums">
                {saisies}
                <span className="text-sm font-normal text-crayon"> sur {total}</span>
              </dd>
              <dd className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-fond">
                <span className="block h-full bg-bic" style={{ width: `${total ? (saisies / total) * 100 : 0}%` }} />
              </dd>
            </>
          ) : (
            <>
              <dt className="text-sm text-crayon">Élèves classés</dt>
              <dd className="text-xl font-bold tabular-nums">
                {st.classes}
                <span className="text-sm font-normal text-crayon"> sur {st.eff}</span>
              </dd>
              {note && <dd className="text-sm text-crayon">{note}</dd>}
            </>
          )}
        </div>
      </dl>
    </section>
  );
}
