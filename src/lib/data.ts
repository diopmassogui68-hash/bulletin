import { supabase } from "./supabase/client";
import type { Classe, ClasseComplete, Eleve, Matiere, NotesMap, Parametres } from "./types";

function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data;
}

export type ClasseResume = Classe & { nb_eleves: number; nb_matieres: number };

export async function listerClasses(): Promise<ClasseResume[]> {
  const rows = check(
    await supabase()
      .from("classes")
      .select("id, nom, annee, base, periodes, type_periode, eleves(count), matieres(count)")
      .order("created_at"),
  ) as (Classe & { eleves: { count: number }[]; matieres: { count: number }[] })[];
  return rows.map(({ eleves, matieres, ...c }) => ({
    ...c,
    nb_eleves: eleves[0]?.count ?? 0,
    nb_matieres: matieres[0]?.count ?? 0,
  }));
}

/** Supabase renvoie au plus 1000 lignes par requête : on lit les notes par paquets. */
async function toutesLesNotes(classeId: string) {
  const out: { eleve_id: string; matiere_id: string; periode: number; valeur: number }[] = [];
  const taille = 1000;
  for (let from = 0; ; from += taille) {
    const page = check(
      await supabase()
        .from("notes")
        .select("eleve_id, matiere_id, periode, valeur")
        .eq("classe_id", classeId)
        .order("eleve_id")
        .order("matiere_id")
        .order("periode")
        .range(from, from + taille - 1),
    ) as typeof out;
    out.push(...page);
    if (page.length < taille) break;
  }
  return out;
}

/** Noms officiels des matières : « LC » → « Langue et communication », « Recitation et chants » → « Récitation ou chant ». */
function nomCorrige(nom: string): string | null {
  const n = nom.trim();
  if (/^lc(\s*\(\s*langue et communication\s*\))?$/i.test(n)) return "Langue et communication";
  if (/^r[ée]citation\s+(et|ou)\s+chants?$/i.test(n) && n !== "Récitation ou chant") return "Récitation ou chant";
  return null;
}

export async function chargerClasse(id: string): Promise<ClasseComplete | null> {
  const sb = supabase();
  const [c, m, e, n] = await Promise.all([
    sb.from("classes").select("id, nom, annee, base, periodes, type_periode").eq("id", id).maybeSingle(),
    sb.from("matieres").select("id, classe_id, nom, bareme, ordre").eq("classe_id", id).order("ordre"),
    sb.from("eleves").select("id, classe_id, nom, ordre").eq("classe_id", id).order("ordre"),
    toutesLesNotes(id),
  ]);
  const classe = check(c) as Classe | null;
  if (!classe) return null;
  const notes: NotesMap = {};
  for (const r of n) {
    ((notes[r.periode] ??= {})[r.eleve_id] ??= {})[r.matiere_id] = Number(r.valeur);
  }
  const matieres = (check(m) as Matiere[]).map((x) => ({ ...x, bareme: Number(x.bareme) }));
  for (const x of matieres) {
    const nouveau = nomCorrige(x.nom);
    if (nouveau) {
      x.nom = nouveau;
      // Corrige aussi la base, une fois pour toutes (.then lance la requête, sans bloquer l'affichage).
      sb.from("matieres").update({ nom: nouveau }).eq("id", x.id).then(() => {});
    }
  }
  return {
    classe,
    matieres,
    eleves: check(e) as Eleve[],
    notes,
  };
}

export async function enregistrerNote(
  classeId: string,
  periode: number,
  eleveId: string,
  matiereId: string,
  valeur: number | null,
) {
  const sb = supabase();
  if (valeur == null) {
    check(
      await sb.from("notes").delete().match({ eleve_id: eleveId, matiere_id: matiereId, periode }),
    );
  } else {
    check(
      await sb.from("notes").upsert(
        {
          classe_id: classeId,
          eleve_id: eleveId,
          matiere_id: matiereId,
          periode,
          valeur,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "eleve_id,matiere_id,periode" },
      ),
    );
  }
}

export type BrouillonClasse = {
  id?: string;
  nom: string;
  annee: string;
  base: number;
  periodes: number;
  type_periode: Classe["type_periode"];
  matieres: { id: string; nom: string; bareme: number }[];
  eleves: { id: string; nom: string }[];
};

export async function enregistrerClasse(d: BrouillonClasse): Promise<string> {
  const sb = supabase();
  const champs = { nom: d.nom, annee: d.annee, base: d.base, periodes: d.periodes, type_periode: d.type_periode };
  let id = d.id;

  if (id) {
    check(await sb.from("classes").update(champs).eq("id", id));
    // Retire ce qui a été supprimé dans le formulaire (les notes partent avec, en cascade)
    const garderM = d.matieres.map((m) => m.id);
    const garderE = d.eleves.map((e) => e.id);
    let qm = sb.from("matieres").delete().eq("classe_id", id);
    if (garderM.length) qm = qm.not("id", "in", `(${garderM.join(",")})`);
    check(await qm);
    let qe = sb.from("eleves").delete().eq("classe_id", id);
    if (garderE.length) qe = qe.not("id", "in", `(${garderE.join(",")})`);
    check(await qe);
    check(await sb.from("notes").delete().eq("classe_id", id).gte("periode", d.periodes));
  } else {
    id = (check(await sb.from("classes").insert(champs).select("id").single()) as { id: string }).id;
  }

  if (d.matieres.length) {
    check(
      await sb
        .from("matieres")
        .upsert(d.matieres.map((m, i) => ({ id: m.id, classe_id: id, nom: m.nom, bareme: m.bareme, ordre: i }))),
    );
  }
  if (d.eleves.length) {
    check(
      await sb.from("eleves").upsert(d.eleves.map((e, i) => ({ id: e.id, classe_id: id, nom: e.nom, ordre: i }))),
    );
  }
  return id!;
}

export async function supprimerClasse(id: string) {
  check(await supabase().from("classes").delete().eq("id", id));
}

export async function lireParametres(): Promise<Parametres> {
  const r = check(await supabase().from("ecole_parametres").select("ecole, enseignant").maybeSingle()) as Parametres | null;
  return r ?? { ecole: "", enseignant: "" };
}

export async function enregistrerParametres(p: Parametres) {
  const {
    data: { user },
  } = await supabase().auth.getUser();
  if (!user) return;
  check(
    await supabase()
      .from("ecole_parametres")
      .upsert({ user_id: user.id, ...p, updated_at: new Date().toISOString() }),
  );
}
