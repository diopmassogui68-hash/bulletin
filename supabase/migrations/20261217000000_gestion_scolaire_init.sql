-- Cahier de Notes : schéma de la base (déjà appliqué sur le projet Supabase)

create table public.ecole_parametres (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  ecole text not null default '',
  enseignant text not null default '',
  updated_at timestamptz not null default now()
);

create table public.classes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nom text not null check (length(trim(nom)) > 0),
  annee text not null,
  base smallint not null default 10 check (base in (10, 20)),
  periodes smallint not null default 3 check (periodes between 1 and 4),
  type_periode text not null default 'Semestre' check (type_periode in ('Semestre', 'Trimestre')),
  created_at timestamptz not null default now()
);

create table public.matieres (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  classe_id uuid not null references public.classes(id) on delete cascade,
  nom text not null check (length(trim(nom)) > 0),
  bareme numeric(6,2) not null check (bareme > 0),
  ordre int not null default 0
);

create table public.eleves (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  classe_id uuid not null references public.classes(id) on delete cascade,
  nom text not null check (length(trim(nom)) > 0),
  ordre int not null default 0
);

create table public.notes (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  classe_id uuid not null references public.classes(id) on delete cascade,
  eleve_id uuid not null references public.eleves(id) on delete cascade,
  matiere_id uuid not null references public.matieres(id) on delete cascade,
  periode smallint not null check (periode >= 0),
  valeur numeric(6,2) not null check (valeur >= 0),
  updated_at timestamptz not null default now(),
  primary key (eleve_id, matiere_id, periode)
);

create index on public.classes (user_id);
create index on public.matieres (classe_id);
create index on public.matieres (user_id);
create index on public.eleves (classe_id);
create index on public.eleves (user_id);
create index on public.notes (classe_id, periode);
create index on public.notes (matiere_id);
create index on public.notes (user_id);

alter table public.ecole_parametres enable row level security;
alter table public.classes enable row level security;
alter table public.matieres enable row level security;
alter table public.eleves enable row level security;
alter table public.notes enable row level security;

-- Chaque enseignant ne voit et ne modifie que ses propres données
create policy "proprietaire" on public.ecole_parametres for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "proprietaire" on public.classes for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "proprietaire" on public.matieres for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid())
    and exists (select 1 from public.classes c where c.id = classe_id and c.user_id = (select auth.uid())));
create policy "proprietaire" on public.eleves for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid())
    and exists (select 1 from public.classes c where c.id = classe_id and c.user_id = (select auth.uid())));
create policy "proprietaire" on public.notes for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid())
    and exists (select 1 from public.classes c where c.id = classe_id and c.user_id = (select auth.uid())));
