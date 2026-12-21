import type { Classe, Eleve, Matiere, NotesMap } from "./types";

export const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export const fmt = (n: number | null | undefined, d = 2) =>
  n == null ? "—" : n.toLocaleString("fr-FR", { minimumFractionDigits: d, maximumFractionDigits: d });

export const fmtTotal = (n: number) => n.toLocaleString("fr-FR", { maximumFractionDigits: 2 });

export function anneeScolaire(d = new Date()) {
  const y = d.getFullYear();
  return d.getMonth() >= 7 ? `${y}-${y + 1}` : `${y - 1}-${y}`;
}

export const perLabel = (c: Classe, p: number) =>
  (p === 0 ? "1er " : `${p + 1}e `) + c.type_periode.toLowerCase();
export const perShort = (c: Classe, p: number) => c.type_periode[0] + (p + 1);

export const getNote = (n: NotesMap, p: number, e: string, m: string): number | null => n[p]?.[e]?.[m] ?? null;

type Classable = { moy: number | null; rang: number | null; ex: boolean };

/** Rang « à la française » : deux 1ers ex æquo → le suivant est 3e. */
export function classer<T extends Classable>(rows: T[]): T[] {
  const vals = rows.map((r) => r.moy).filter((v): v is number => v != null);
  for (const r of rows) {
    if (r.moy == null) {
      r.rang = null;
      r.ex = false;
      continue;
    }
    const m = r.moy;
    r.rang = 1 + vals.filter((v) => v > m).length;
    r.ex = vals.filter((v) => v === m).length > 1;
  }
  return rows;
}

export type LignePeriode = Classable & {
  e: Eleve;
  total: number;
  max: number;
  n: number;
  manque: number;
};

export function calcPeriode(c: Classe, mats: Matiere[], eleves: Eleve[], notes: NotesMap, p: number): LignePeriode[] {
  return classer(
    eleves.map((e) => {
      let total = 0,
        max = 0,
        n = 0;
      for (const m of mats) {
        const v = getNote(notes, p, e.id, m.id);
        if (v != null) {
          total += v;
          max += m.bareme;
          n++;
        }
      }
      return {
        e,
        total: round2(total),
        max,
        n,
        manque: mats.length - n,
        moy: max > 0 ? round2((total / max) * c.base) : null,
        rang: null,
        ex: false,
      };
    }),
  );
}

export type LigneAnnuelle = Classable & { e: Eleve; moys: (number | null)[]; manque: number };

export function calcAnnuel(c: Classe, mats: Matiere[], eleves: Eleve[], notes: NotesMap): LigneAnnuelle[] {
  const per = Array.from({ length: c.periodes }, (_, p) => calcPeriode(c, mats, eleves, notes, p));
  return classer(
    eleves.map((e, i) => {
      const moys = per.map((pr) => pr[i].moy);
      const ok = moys.filter((v): v is number => v != null);
      return {
        e,
        moys,
        manque: c.periodes - ok.length,
        moy: ok.length ? round2(ok.reduce((a, b) => a + b, 0) / ok.length) : null,
        rang: null,
        ex: false,
      };
    }),
  );
}

export type Stats = {
  eff: number;
  classes: number;
  moyC: number | null;
  max: number | null;
  min: number | null;
  reussi: number;
  taux: number | null;
};

export function stats(rows: { moy: number | null }[], base: number): Stats {
  const v = rows.map((r) => r.moy).filter((x): x is number => x != null);
  const reussi = v.filter((x) => x >= base / 2).length;
  return {
    eff: rows.length,
    classes: v.length,
    moyC: v.length ? round2(v.reduce((a, b) => a + b, 0) / v.length) : null,
    max: v.length ? Math.max(...v) : null,
    min: v.length ? Math.min(...v) : null,
    reussi,
    taux: v.length ? Math.round((reussi / v.length) * 100) : null,
  };
}

/** Les appréciations, de la meilleure à la plus faible. Seuils sur 10 : 9, 8, 7, 6, 5, puis Faible. */
export const APPRECIATIONS = ["Excellent", "Très satisfaisant", "Satisfaisant", "Assez bien", "Passable", "Faible"] as const;
export type Appreciation = { texte: (typeof APPRECIATIONS)[number]; ton: "ok" | "i" };

export function apprec(moy: number | null, base: number): Appreciation | null {
  if (moy == null) return null;
  // Sur la moyenne affichée (2 décimales) : 8,995 s'affiche 9,00 donc compte comme 9.
  const sur10 = ((Math.round(moy * 100) / 100) * 10) / base;
  const i = sur10 >= 9 ? 0 : sur10 >= 8 ? 1 : sur10 >= 7 ? 2 : sur10 >= 6 ? 3 : sur10 >= 5 ? 4 : 5;
  return { texte: APPRECIATIONS[i], ton: i === 5 ? "i" : "ok" };
}

export const rangTxt = (r: Classable, long = false) =>
  r.rang == null ? "—" : (r.rang === 1 ? "1er" : `${r.rang}e`) + (r.ex ? (long ? " ex æquo" : " ex") : "");

export const parRang = <T extends Classable & { e: Eleve }>(a: T, b: T) =>
  (a.rang ?? 1e9) - (b.rang ?? 1e9) || a.e.nom.localeCompare(b.e.nom, "fr");
