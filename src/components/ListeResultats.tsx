import type { LignePeriode } from "@/lib/calculs";
import { fmt, parRang } from "@/lib/calculs";
import type { Classe, Matiere } from "@/lib/types";
import type { EnTeteBulletin } from "./Bulletin";

const nb = (n: number) => String(n).replace(".", ",");

/** Feuille A4 : tous les élèves de la classe avec leur total, leur moyenne et leur rang. */
export function ListeResultats({
  classe,
  matieres,
  p,
  lignes,
  entete,
}: {
  classe: Classe;
  matieres: Matiere[];
  p: number;
  lignes: LignePeriode[];
  entete: EnTeteBulletin;
}) {
  const totMax = matieres.reduce((s, m) => s + m.bareme, 0);
  const tries = [...lignes].sort(parRang);
  // Les lignes se resserrent quand la classe est grande, pour tenir sur une feuille.
  const hauteur = Math.min(8, Math.max(5, 205 / Math.max(tries.length, 1)));

  return (
    <article className="liste-page" aria-label={`Liste des résultats de ${classe.nom}`}>
      <div className="liste-entete">
        <div>
          <div><u>IEF</u> : {entete.ief}</div>
          <div><u>ECOLE</u> : {entete.ecole}</div>
          <div><u>CLASSE</u> : {classe.nom}</div>
          <div><u>EFFECTIF</u> : {lignes.length}</div>
        </div>
        <div className="text-right">
          <div><u>ANNÉE SCOLAIRE</u> : {classe.annee.replace("-", "/")}</div>
          <div>
            {p + 1}
            <sup>{p === 0 ? "er" : "e"}</sup> {classe.type_periode.toUpperCase()}
          </div>
        </div>
      </div>

      <div className="liste-titre">LISTE DES RÉSULTATS</div>

      <table className="liste-table">
        <colgroup>
          <col style={{ width: "12mm" }} />
          <col />
          <col style={{ width: "28mm" }} />
          <col style={{ width: "28mm" }} />
          <col style={{ width: "24mm" }} />
        </colgroup>
        <thead>
          <tr>
            <th>N°</th>
            <th>Prénoms et Nom</th>
            <th>Total / {nb(totMax)}</th>
            <th>Moyenne / {classe.base}</th>
            <th>Rang</th>
          </tr>
        </thead>
        <tbody>
          {tries.map((l, i) => (
            <tr key={l.e.id} style={{ height: `${hauteur}mm` }}>
              <td className="liste-c">{i + 1}</td>
              <td className="liste-nom">{l.e.nom}</td>
              <td className="liste-c">{l.n ? nb(l.total) : ""}</td>
              <td className="liste-c">{l.moy == null ? "" : fmt(l.moy)}</td>
              <td className="liste-c">
                {l.rang != null && (
                  <>
                    {l.rang}
                    <sup>{l.rang === 1 ? "er" : "e"}</sup>
                    {l.ex && " ex"}
                  </>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </article>
  );
}
