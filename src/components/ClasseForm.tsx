"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { anneeScolaire, perLabel } from "@/lib/calculs";
import { chargerClasse, enregistrerClasse, supprimerClasse } from "@/lib/data";
import type { NotesMap, TypePeriode } from "@/lib/types";
import { CLE_DERNIERE, Chargement, useCoquille } from "./Coquille";
import { useToast } from "./Toast";

type LigneMat = { id: string; nom: string; bareme: string };
type LigneEl = { id: string; nom: string };
type Brouillon = {
  nom: string;
  annee: string;
  base: number;
  periodes: number;
  type_periode: TypePeriode;
  matieres: LigneMat[];
  eleves: LigneEl[];
};

const NIVEAUX = ["CI", "CP", "CE1", "CE2", "CM1", "CM2"];
const SUGG = ["Langage", "Lecture", "Écriture", "Français", "Mathématiques", "Calcul", "Géométrie", "Découverte du monde", "Éducation religieuse", "Éducation civique", "Dessin", "EPS"];
const DECOUPAGES: [number, TypePeriode, string][] = [
  [3, "Semestre", "3 semestres"],
  [2, "Semestre", "2 semestres"],
  [3, "Trimestre", "3 trimestres"],
];

const vide = (): Brouillon => ({ nom: "", annee: anneeScolaire(), base: 10, periodes: 3, type_periode: "Semestre", matieres: [], eleves: [] });

function Section({ titre, aide, children }: { titre: string; aide?: string; children: React.ReactNode }) {
  return (
    <section className="border-b-[1.5px] border-trait px-6 py-7 last:border-b-0 sm:px-8">
      <h2 className="text-xl font-bold">{titre}</h2>
      {aide && <p className="aide mt-1 max-w-prose">{aide}</p>}
      {children}
    </section>
  );
}

export function ClasseForm() {
  const { id } = useParams<{ id?: string }>();
  const router = useRouter();
  const toast = useToast();
  const { recharger } = useCoquille();
  const [d, setD] = useState<Brouillon | null>(id ? null : vide());
  const [origine, setOrigine] = useState<{ periodes: number; notes: NotesMap } | null>(null);
  const [nouveaux, setNouveaux] = useState("");
  const [tri, setTri] = useState(false);
  const [envoi, setEnvoi] = useState(false);
  const focusId = useRef<string | null>(null);

  useEffect(() => {
    if (!id) return;
    chargerClasse(id)
      .then((r) => {
        if (!r) return router.replace("/");
        setD({
          ...r.classe,
          matieres: r.matieres.map((m) => ({ id: m.id, nom: m.nom, bareme: String(m.bareme).replace(".", ",") })),
          eleves: r.eleves.map((e) => ({ id: e.id, nom: e.nom })),
        });
        setOrigine({ periodes: r.classe.periodes, notes: r.notes });
      })
      .catch(() => toast("Impossible d'ouvrir la classe.", true));
  }, [id, router, toast]);

  // Place le curseur dans la matière qui vient d'être ajoutée
  useEffect(() => {
    if (!focusId.current) return;
    const el = document.querySelector<HTMLInputElement>(`[data-focus="${focusId.current}"]`);
    focusId.current = null;
    el?.focus();
    el?.select();
  });

  if (!d) return <Chargement />;

  const maj = (p: Partial<Brouillon>) => setD({ ...d, ...p });
  const aDesNotes = (cle: "e" | "m", ident: string) =>
    !!origine &&
    Object.values(origine.notes).some((pe) =>
      Object.entries(pe).some(([e, ms]) => (cle === "e" ? e === ident && Object.keys(ms).length > 0 : ms[ident] != null)),
    );

  function ajouterMatiere(nom = "") {
    const m = { id: crypto.randomUUID(), nom, bareme: "" };
    focusId.current = nom ? `bar-${m.id}` : `nom-${m.id}`;
    maj({ matieres: [...d!.matieres, m] });
  }

  async function enregistrer() {
    const nom = d!.nom.trim();
    if (!nom) {
      document.getElementById("nom")?.focus();
      return toast("Donnez un nom à la classe.", true);
    }
    const matieres: { id: string; nom: string; bareme: number }[] = [];
    for (const m of d!.matieres) {
      const n = m.nom.trim();
      const b = m.bareme.trim().replace(",", ".");
      if (!n && !b) continue;
      if (!n) return toast("Une matière n'a pas de nom.", true);
      if (!b || !(Number(b) > 0)) {
        document.querySelector<HTMLInputElement>(`[data-focus="bar-${m.id}"]`)?.focus();
        return toast(`Indiquez sur combien est noté « ${n} ».`, true);
      }
      matieres.push({ id: m.id, nom: n, bareme: Number(b) });
    }
    const eleves = [
      ...d!.eleves.map((e) => ({ ...e, nom: e.nom.trim() })).filter((e) => e.nom),
      ...nouveaux
        .split(/\r?\n/)
        .map((s) => s.replace(/\s+/g, " ").trim())
        .filter(Boolean)
        .map((n) => ({ id: crypto.randomUUID(), nom: n })),
    ];
    if (tri) eleves.sort((a, b) => a.nom.localeCompare(b.nom, "fr"));

    if (origine && d!.periodes < origine.periodes) {
      const perdues = Object.entries(origine.notes).some(([p, pe]) => Number(p) >= d!.periodes && Object.values(pe).some((x) => Object.keys(x).length));
      if (perdues && !confirm(`Les notes du ${perLabel({ ...d!, id: "" }, d!.periodes)} seront effacées. Continuer ?`)) return;
    }

    setEnvoi(true);
    try {
      const nid = await enregistrerClasse({
        id,
        nom,
        annee: d!.annee.trim() || anneeScolaire(),
        base: d!.base,
        periodes: d!.periodes,
        type_periode: d!.type_periode,
        matieres,
        eleves,
      });
      await recharger();
      toast(id ? "Classe enregistrée" : "Classe créée. Vous pouvez taper les notes.");
      router.push(`/classes/${nid}`);
    } catch {
      setEnvoi(false);
      toast("L'enregistrement n'a pas abouti. Vérifiez la connexion internet et réessayez.", true);
    }
  }

  async function supprimer() {
    if (!id || !confirm(`Supprimer la classe « ${d!.nom} » et toutes ses notes ? Cette action est définitive.`)) return;
    try {
      await supprimerClasse(id);
      localStorage.removeItem(CLE_DERNIERE);
      await recharger();
      toast("Classe supprimée");
      router.push("/");
    } catch {
      toast("La suppression n'a pas abouti.", true);
    }
  }

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="mb-5 text-[2rem] font-bold leading-tight">{id ? `Modifier ${d.nom || "la classe"}` : "Nouvelle classe"}</h1>

      <div className="rounded-md border-[1.5px] border-trait bg-white">
        <Section titre="La classe">
          <label className="etiquette" htmlFor="nom">Nom de la classe</label>
          <div className="flex flex-wrap items-center gap-3">
            <input id="nom" className="champ max-w-xs" autoFocus={!id} value={d.nom} onChange={(e) => maj({ nom: e.target.value })} placeholder="CP A" />
            <div className="choix" role="group" aria-label="Niveau">
              {NIVEAUX.map((n) => (
                <button key={n} aria-pressed={d.nom.trim().split(" ")[0] === n} onClick={() => { maj({ nom: n + " " }); document.getElementById("nom")?.focus(); }}>
                  {n}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-1 grid gap-x-8 sm:grid-cols-[auto_auto_1fr]">
            <div>
              <label className="etiquette" htmlFor="annee">Année scolaire</label>
              <input id="annee" className="champ !w-40" value={d.annee} onChange={(e) => maj({ annee: e.target.value })} />
            </div>
            <div>
              <span className="etiquette">Moyenne sur</span>
              <div className="choix">
                {[10, 20].map((b) => (
                  <button key={b} aria-pressed={d.base === b} onClick={() => maj({ base: b })}>{b}</button>
                ))}
              </div>
            </div>
            <div>
              <span className="etiquette">Découpage de l&apos;année</span>
              <div className="choix">
                {DECOUPAGES.map(([n, t, txt]) => (
                  <button key={txt} aria-pressed={d.periodes === n && d.type_periode === t} onClick={() => maj({ periodes: n, type_periode: t })}>{txt}</button>
                ))}
              </div>
            </div>
          </div>
        </Section>

        <Section titre="Matières et barèmes" aide="Pour chaque matière, la note maximale : sur 10, sur 20, sur 40, sur 70…">
          <div className="mt-4 flex flex-col gap-2">
            {d.matieres.map((m, i) => (
              <div key={m.id} className="flex items-center gap-2.5">
                <input data-focus={`nom-${m.id}`} className="champ flex-1" value={m.nom} placeholder="Nom de la matière" aria-label="Nom de la matière"
                  onChange={(e) => maj({ matieres: d.matieres.map((x, j) => (j === i ? { ...x, nom: e.target.value } : x)) })} />
                <span className="text-crayon">sur</span>
                <input data-focus={`bar-${m.id}`} className="champ !w-20 text-center font-bold" inputMode="decimal" value={m.bareme} placeholder="20" aria-label={`Barème de ${m.nom || "la matière"}`}
                  onChange={(e) => maj({ matieres: d.matieres.map((x, j) => (j === i ? { ...x, bareme: e.target.value } : x)) })}
                  onKeyDown={(e) => { if (e.key === "Enter" && i === d.matieres.length - 1) ajouterMatiere(); }} />
                <button className="grid size-11 shrink-0 place-items-center rounded-md text-xl text-crayon hover:bg-marge-l hover:text-marge" aria-label={`Retirer ${m.nom || "cette matière"}`}
                  onClick={() => {
                    if (aDesNotes("m", m.id) && !confirm("Cette matière a déjà des notes. Elles seront effacées. Continuer ?")) return;
                    maj({ matieres: d.matieres.filter((x) => x.id !== m.id) });
                  }}>
                  ×
                </button>
              </div>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-x-1 gap-y-1">
            <button className="btn mr-2" onClick={() => ajouterMatiere()}>Ajouter une matière</button>
            {SUGG.filter((s) => !d.matieres.some((m) => m.nom.trim().toLowerCase() === s.toLowerCase())).map((s) => (
              <button key={s} className="rounded-md px-2.5 py-2 font-bold text-bic hover:bg-bic-l" onClick={() => ajouterMatiere(s)}>
                + {s}
              </button>
            ))}
          </div>
        </Section>

        <Section titre="Élèves" aide={d.eleves.length ? `${d.eleves.length} élèves. Corrigez un nom directement dans sa case.` : undefined}>
          {d.eleves.length > 0 && (
            <ol className="mt-4 grid gap-x-6 gap-y-2 sm:grid-cols-2">
              {d.eleves.map((e, i) => (
                <li key={e.id} className="flex items-center gap-2">
                  <span className="w-7 text-right text-crayon">{i + 1}</span>
                  <input className="champ flex-1" value={e.nom} aria-label={`Élève ${i + 1}`} onChange={(ev) => maj({ eleves: d.eleves.map((x, j) => (j === i ? { ...x, nom: ev.target.value } : x)) })} />
                  <button className="grid size-11 shrink-0 place-items-center rounded-md text-xl text-crayon hover:bg-marge-l hover:text-marge" aria-label={`Retirer ${e.nom}`}
                    onClick={() => {
                      if (aDesNotes("e", e.id) && !confirm(`Retirer ${e.nom} ? Ses notes seront effacées.`)) return;
                      maj({ eleves: d.eleves.filter((x) => x.id !== e.id) });
                    }}>
                    ×
                  </button>
                </li>
              ))}
            </ol>
          )}
          <label className="etiquette" htmlFor="nouveaux">
            {d.eleves.length ? "Ajouter des élèves, un nom par ligne" : "Tapez ou collez la liste des élèves, un nom par ligne"}
          </label>
          <textarea id="nouveaux" className="champ leading-[1.9]" rows={8} value={nouveaux} onChange={(e) => setNouveaux(e.target.value)} placeholder={"Awa Diop\nMoussa Ndiaye\nFatou Sow"} />
          <label className="mt-3 flex cursor-pointer items-center gap-2.5">
            <input type="checkbox" className="size-5 accent-bic" checked={tri} onChange={(e) => setTri(e.target.checked)} />
            Ranger les élèves par ordre alphabétique
          </label>
        </Section>
      </div>

      <div className="sticky bottom-0 mt-2 flex flex-wrap items-center justify-between gap-3 bg-fond py-4">
        {id ? (
          <button className="btn btn-danger" onClick={supprimer}>Supprimer la classe</button>
        ) : (
          <span />
        )}
        <div className="flex gap-2">
          <button className="btn btn-grand" onClick={() => router.back()}>Annuler</button>
          <button className="btn btn-pri btn-grand" onClick={enregistrer} disabled={envoi}>
            {envoi ? "Enregistrement…" : id ? "Enregistrer" : "Créer la classe"}
          </button>
        </div>
      </div>
    </div>
  );
}
