# Cahier de Notes — gestion scolaire

Application web pour gérer les notes d'une classe : barème par matière (sur 10, 20, 40, 70…), moyennes,
classement avec ex æquo (1er, 1er, 3e…), moyenne par semestre/trimestre et moyenne annuelle,
export Excel / CSV et impression.

**Stack** : Next.js 16 (App Router) · React 19 · Tailwind CSS 4 · Supabase (PostgreSQL + Auth).

## Démarrer

```bash
npm install
cp .env.example .env.local   # puis renseigner l'URL et la clé publique Supabase
npm run dev                  # http://localhost:3210 (Next.js)
npm run dev:vinext           # http://localhost:3001 (version Cloudflare)
```

## Base de données

Le schéma est dans [`supabase/migrations/`](supabase/migrations/). Tables : `classes`, `matieres`, `eleves`,
`notes`, `ecole_parametres`. Chaque table est protégée par Row Level Security : un compte ne voit
et ne modifie que ses propres données.

## Règles de calcul

- **Moyenne d'une période** = (somme des notes ÷ somme des barèmes des matières notées) × base (10 ou 20).
  Une matière sans note n'est pas comptée ; l'élève est signalé « note manquante ».
- **Rang** = 1 + nombre d'élèves ayant une moyenne strictement supérieure → deux 1ers ex æquo, puis 3e.
- **Moyenne annuelle** = moyenne des moyennes de périodes disponibles (marquée provisoire s'il en manque).
- **Appréciation** (en proportion de la base) : ≥ 80 % Très bien · ≥ 70 % Bien · ≥ 60 % Assez bien · ≥ 50 % Passable · sinon Insuffisant.

## Structure

```
src/
  app/            pages : /login, / (mes classes), /classes/nouvelle, /classes/[id], /classes/[id]/modifier
  components/     Accueil, ClasseForm, ClasseVue (saisie, classement, annuel), Entete, Toast
  lib/            calculs.ts (moyennes, rangs), data.ts (Supabase), export.ts (Excel, CSV, impression)
  proxy.ts        session Supabase + redirection vers /login
```

`prototype/index.html` est la première maquette (un seul fichier, sans base de données), conservée pour référence.

## En ligne (Cloudflare Workers)

L'application est déployée sur **https://bulletin.diopmassogui68.workers.dev** avec [vinext](https://github.com/cloudflare/vinext).

```bash
npx cf auth login        # une seule fois : connecte le compte Cloudflare
npm run deploy:vinext    # construit et met en ligne la version actuelle
```

Configuration : `vite.config.ts` et `cloudflare.config.ts` (Worker `bulletin`, sans cache).
Les valeurs `NEXT_PUBLIC_SUPABASE_*` de `.env.local` sont intégrées au moment de la construction.
