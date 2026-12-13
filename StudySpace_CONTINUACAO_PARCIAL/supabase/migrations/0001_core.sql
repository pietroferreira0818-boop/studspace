-- 0001_core.sql — executar primeiro (e única, por enquanto). NÃO foi executada em um Postgres real nesta etapa.
-- Isolamento: toda tabela tem user_id; FKs compostas (id, user_id) impedem apontar para linhas de outro usuário.
create extension if not exists pgcrypto;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null, daily_goal_min int not null default 120 check (daily_goal_min between 15 and 600),
  created_at timestamptz not null default now());

create table public.subjects (
  id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null, color text not null default '#2f5fd0', description text, created_at timestamptz not null default now(), unique (id, user_id));

create table public.notebooks (
  id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  subject_id uuid not null, name text not null, description text, created_at timestamptz not null default now(), unique (id, user_id),
  foreign key (subject_id, user_id) references public.subjects (id, user_id) on delete cascade);

create table public.topics (
  id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  subject_id uuid not null, title text not null, minutes int not null check (minutes > 0),
  importance smallint not null default 2 check (importance between 1 and 3), difficulty smallint not null default 2 check (difficulty between 1 and 3),
  knowledge smallint not null default 0 check (knowledge between 0 and 2), origin text not null default 'manual' check (origin in ('manual','material')),
  planned_on date, done_on date, created_at timestamptz not null default now(), unique (id, user_id),
  foreign key (subject_id, user_id) references public.subjects (id, user_id) on delete cascade);

create table public.topic_notebooks (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade, topic_id uuid not null, notebook_id uuid not null,
  primary key (topic_id, notebook_id),
  foreign key (topic_id, user_id) references public.topics (id, user_id) on delete cascade,
  foreign key (notebook_id, user_id) references public.notebooks (id, user_id) on delete cascade);

create table public.materials (
  id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  notebook_id uuid not null, name text not null, kind text not null check (kind in ('pdf','slides','doc','image')), size_bytes bigint not null default 0,
  storage_path text, status text not null default 'unprocessed' check (status in ('demo','unprocessed','processed','failed')),
  selected boolean not null default true, created_at timestamptz not null default now(), unique (id, user_id),
  foreign key (notebook_id, user_id) references public.notebooks (id, user_id) on delete cascade);

create table public.material_topics (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade, material_id uuid not null, topic_id uuid not null,
  primary key (material_id, topic_id),
  foreign key (material_id, user_id) references public.materials (id, user_id) on delete cascade,
  foreign key (topic_id, user_id) references public.topics (id, user_id) on delete cascade);

create table public.notes (
  id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  notebook_id uuid not null, title text not null default 'Anotações', content text not null default '', created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  foreign key (notebook_id, user_id) references public.notebooks (id, user_id) on delete cascade);

create table public.conversations (
  id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  notebook_id uuid, mode text not null default 'professor' check (mode in ('professor','socratic','examiner','summarizer')),
  created_at timestamptz not null default now(), unique (id, user_id),
  foreign key (notebook_id, user_id) references public.notebooks (id, user_id) on delete cascade);

create table public.messages (
  id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  conversation_id uuid not null, role text not null check (role in ('user','assistant')), text text not null,
  sources jsonb not null default '[]', simulated boolean not null default false, created_at timestamptz not null default now(),
  foreign key (conversation_id, user_id) references public.conversations (id, user_id) on delete cascade);

create table public.exams (
  id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null, exam_date date not null, availability jsonb not null default '{}', status text not null default 'active' check (status in ('active','archived')),
  created_at timestamptz not null default now(), unique (id, user_id));

create table public.exam_topics (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade, exam_id uuid not null, topic_id uuid not null,
  primary key (exam_id, topic_id),
  foreign key (exam_id, user_id) references public.exams (id, user_id) on delete cascade,
  foreign key (topic_id, user_id) references public.topics (id, user_id) on delete cascade);

create table public.topic_reviews (
  id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  topic_id uuid not null, done_on date not null, result text not null check (result in ('good','bad')), created_at timestamptz not null default now(),
  foreign key (topic_id, user_id) references public.topics (id, user_id) on delete cascade);

create table public.decks (
  id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  topic_id uuid not null, name text not null, created_at timestamptz not null default now(), unique (id, user_id),
  foreign key (topic_id, user_id) references public.topics (id, user_id) on delete cascade);

create table public.flashcards (
  id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  deck_id uuid not null, topic_id uuid not null, front text not null, back text not null, due_on date, created_at timestamptz not null default now(),
  foreign key (deck_id, user_id) references public.decks (id, user_id) on delete cascade,
  foreign key (topic_id, user_id) references public.topics (id, user_id) on delete cascade);

create table public.questions (
  id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  topic_id uuid not null, prompt text not null, options jsonb not null, answer int not null check (answer >= 0), explanation text not null default '',
  created_at timestamptz not null default now(),
  foreign key (topic_id, user_id) references public.topics (id, user_id) on delete cascade);

create table public.learning_events (
  id uuid primary key default gen_random_uuid(), user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  topic_id uuid not null, kind text not null check (kind in ('study','review','flashcard','quiz','tutor')), correct boolean,
  minutes int not null default 0 check (minutes >= 0), at timestamptz not null default now(), ref_id uuid,
  foreign key (topic_id, user_id) references public.topics (id, user_id) on delete cascade);

-- Índices
create index on public.notebooks (user_id, subject_id);
create index on public.topics (user_id, subject_id);
create index on public.materials (user_id, notebook_id);
create index on public.notes (user_id, notebook_id);
create index on public.messages (conversation_id, created_at);
create index on public.topic_reviews (topic_id, done_on);
create index on public.flashcards (user_id, topic_id);
create index on public.questions (user_id, topic_id);
create index on public.learning_events (user_id, topic_id, at desc);

-- RLS: cada usuário só enxerga e altera as próprias linhas.
do $$ declare t text; begin
  foreach t in array array['subjects','notebooks','topics','topic_notebooks','materials','material_topics','notes','conversations','messages',
                           'exams','exam_topics','topic_reviews','decks','flashcards','questions','learning_events'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy %I on public.%I for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t || '_owner', t);
  end loop;
end $$;
alter table public.profiles enable row level security;
create policy profiles_owner on public.profiles for all to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Storage: bucket privado; cada usuário só acessa a pasta <user_id>/...
insert into storage.buckets (id, name, public, file_size_limit) values ('materials', 'materials', false, 52428800) on conflict (id) do nothing;
create policy materials_owner on storage.objects for all to authenticated
  using (bucket_id = 'materials' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'materials' and (storage.foldername(name))[1] = (select auth.uid())::text);
