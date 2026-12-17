export type TypePeriode = "Semestre" | "Trimestre";

export type Classe = {
  id: string;
  nom: string;
  annee: string;
  base: number;
  periodes: number;
  type_periode: TypePeriode;
};

export type Matiere = { id: string; classe_id: string; nom: string; bareme: number; ordre: number };
export type Eleve = { id: string; classe_id: string; nom: string; ordre: number };

/** notes[periode][eleveId][matiereId] = valeur */
export type NotesMap = Record<number, Record<string, Record<string, number>>>;

export type Parametres = { ecole: string; enseignant: string };

export type ClasseComplete = {
  classe: Classe;
  matieres: Matiere[];
  eleves: Eleve[];
  notes: NotesMap;
};
