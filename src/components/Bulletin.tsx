import cachet from "@/assets/cachet-directeur.png";
import signatureMaitre from "@/assets/signature-maitresse.png";
import type { LignePeriode } from "@/lib/calculs";
import { fmt } from "@/lib/calculs";
import type { Classe, Matiere, NotesMap } from "@/lib/types";

/** Les 4 appréciations du bulletin officiel, de la meilleure à la plus faible. */
export const APPRECIATIONS = ["Excellent", "Très satisfaisant", "Satisfaisant", "Peu satisfaisant"] as const;

/** Seuils en proportion de la moyenne : sur 10 → 8 ; 7 ; 5. */
export function appreciationBulletin(moy: number | null, base: number): (typeof APPRECIATIONS)[number] | null {
  if (moy == null) return null;
  const r = moy / base;
  if (r >= 0.8) return "Excellent";
  if (r >= 0.7) return "Très satisfaisant";
  if (r >= 0.5) return "Satisfaisant";
  return "Peu satisfaisant";
}

/** « Mame Diarra Ndiaye » → prénoms « Mame Diarra », nom « Ndiaye ». */
export function separerNom(complet: string) {
  const mots = complet.trim().split(/\s+/);
  if (mots.length < 2) return { prenoms: "", nom: mots[0] ?? "" };
  return { prenoms: mots.slice(0, -1).join(" "), nom: mots[mots.length - 1] };
}

const nb = (n: number) => String(n).replace(".", ",");
const nbNote = (n: number | null | undefined) => (n == null ? "" : nb(n));

export type EnTeteBulletin = { ief: string; ecole: string };

export function Bulletin({
  classe,
  matieres,
  notes,
  p,
  ligne,
  effectif,
  entete,
}: {
  classe: Classe;
  matieres: Matiere[];
  notes: NotesMap;
  p: number;
  ligne: LignePeriode;
  effectif: number;
  entete: EnTeteBulletin;
}) {
  const { prenoms, nom } = separerNom(ligne.e.nom);
  const totMax = matieres.reduce((s, m) => s + m.bareme, 0);
  const ap = appreciationBulletin(ligne.moy, classe.base);
  const periode = classe.type_periode.toUpperCase();

  // Le modèle a 5 matières : la 1re ligne est plus haute. Au-delà, les lignes se partagent la hauteur.
  const hauteurs =
    matieres.length === 5
      ? [12, 8.6, 8.6, 8.6, 8.6]
      : matieres.map(() => Math.max(6.5, 46.4 / Math.max(matieres.length, 1)));
  const hauteurCorps = hauteurs.reduce((a, b) => a + b, 0);
  const decalage = hauteurCorps - 46.4; // ce qui suit descend si le tableau grandit

  return (
    <article className="bul-page" data-eleve={ligne.e.id} aria-label={`Bulletin de ${ligne.e.nom}`}>
      <div className="bul-entete-g">
        <div>IEF : {entete.ief}</div>
        <div>ECOLE : {entete.ecole}</div>
        <div>CLASSE : {classe.nom}</div>
        <div>EFFECTIF : {effectif}</div>
      </div>
      <div className="bul-entete-d">
        <div>ANNÉE SCOLAIRE : {classe.annee.replace("-", "/")}</div>
        <div>
          {p + 1}
          <sup>{p === 0 ? "er" : "e"}</sup> {periode}
        </div>
      </div>

      <div className="bul-prenoms">Prénoms : {prenoms}</div>
      <div className="bul-nom">Nom : {nom}</div>

      <div className="bul-trait" style={{ top: "74.3mm" }} />
      <div className="bul-titre">BULLETIN DE NOTES</div>
      <div className="bul-trait" style={{ top: "83.4mm" }} />

      <table className="bul-notes">
        <colgroup>
          <col style={{ width: "87.1mm" }} />
          <col style={{ width: "20.2mm" }} />
          <col style={{ width: "20.9mm" }} />
          <col style={{ width: "40.5mm" }} />
        </colgroup>
        <thead>
          <tr>
            <th>Matières</th>
            <th>Notes</th>
            <th>Sur</th>
            <th>Appréciations</th>
          </tr>
        </thead>
        <tbody>
          {matieres.map((m, i) => (
            <tr key={m.id} style={{ height: `${hauteurs[i]}mm` }}>
              <td className="bul-matiere">{m.nom}</td>
              <td className="bul-c">{nbNote(notes[p]?.[ligne.e.id]?.[m.id])}</td>
              <td className="bul-c">{nb(m.bareme)}</td>
              {i === 0 && (
                <td rowSpan={matieres.length} className="bul-apprec">
                  {APPRECIATIONS.map((a) => (
                    <span key={a} className={a === ap ? "bul-choisie" : undefined}>
                      {a}
                    </span>
                  ))}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>

      <table className="bul-total" style={{ top: `${154.2 + decalage}mm` }}>
        <colgroup>
          <col style={{ width: "87.1mm" }} />
          <col style={{ width: "20.2mm" }} />
          <col style={{ width: "20.9mm" }} />
        </colgroup>
        <tbody>
          <tr>
            <th>TOTAL</th>
            <td className="bul-c">{ligne.n ? nb(ligne.total) : ""}</td>
            <td className="bul-c">{nb(totMax)}</td>
          </tr>
          <tr>
            <th>MOYENNE</th>
            <td className="bul-c">{ligne.moy == null ? "" : fmt(ligne.moy)}</td>
            <td className="bul-c">{classe.base}</td>
          </tr>
          <tr>
            <th>RANG</th>
            <td className="bul-c bul-rang">
              {ligne.rang != null && (
                <>
                  {ligne.rang}
                  <sup>{ligne.rang === 1 ? "er" : "e"}</sup>
                  {ligne.ex && " ex æquo"}
                </>
              )}
            </td>
            <td className="bul-c">{effectif}</td>
          </tr>
        </tbody>
      </table>

      <div className="bul-signatures" style={{ top: `${189.4 + decalage}mm` }}>
        <span>Le/La maître (ss) e</span>
        <span>Le directeur</span>
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element -- image fixe imprimée telle quelle */}
      <img className="bul-cachet" src={cachet.src} alt="Cachet et signature du directeur" style={{ top: `${199.6 + decalage}mm` }} />
      {/* eslint-disable-next-line @next/next/no-img-element -- image fixe imprimée telle quelle */}
      <img className="bul-sign-maitre" src={signatureMaitre.src} alt="Signature de la maîtresse" style={{ top: `${199.6 + decalage}mm` }} />
      <div className="bul-parents" style={{ top: `${213.6 + decalage}mm` }}>Les parents</div>
    </article>
  );
}
