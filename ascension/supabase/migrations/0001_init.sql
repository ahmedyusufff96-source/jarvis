-- Ascension — initial schema.
--
-- Principles enforced here, not just in the app:
--   * Row-Level Security on every table. A user can only ever see or write
--     rows where user_id = auth.uid().
--   * Content tables (modules, task_templates, achievement_definitions) are
--     read-only to clients; only migrations / the service role write them.
--   * No table stores a score of a person's appearance. assessment_scores
--     holds self-reported habit dimensions (skin routine, fitness, sleep…)
--     with descriptive bands, never a rating of a face or body.
--   * Deleting the auth user cascades to every row the user owns. The
--     delete-account edge function also empties their storage folder.
--   * 18+ is checked server-side from date of birth.
--
-- Every unique constraint below matches an onConflict target used by the
-- client's sync outbox (src/lib/rows.ts) — keep them in step.

create extension if not exists pgcrypto;

-- ─────────────────────────────────────────────────────────────── content ──

create table public.content_versions (
  kind        text primary key check (kind in ('content', 'ruleset')),
  version     text not null,
  updated_at  timestamptz not null default now()
);

create table public.modules (
  slug        text primary key,
  title       text not null,
  category    text not null check (category in ('starting_point','mindset','facial','body','diet','skin_hair','style')),
  phase       text not null check (phase in ('foundation','build','refine','peak')),
  difficulty  text not null,
  tags        text[] not null default '{}',
  minutes     int not null check (minutes > 0),
  summary     text not null,
  body        jsonb not null,
  source      text,
  version     text not null
);

create table public.task_templates (
  key            text primary key,
  module_slug    text not null references public.modules(slug) on delete cascade,
  title          text not null,
  cadence        text not null check (cadence in ('daily','weekly','once')),
  weekday        smallint check (weekday between 0 and 6),
  est_minutes    int not null,
  instructions   text not null,
  carry          boolean not null default false
);
create index on public.task_templates (module_slug);

create table public.achievement_definitions (
  key          text primary key,
  title        text not null,
  description  text not null,
  icon         text not null,
  criteria     jsonb not null
);

-- ────────────────────────────────────────────────────────────── per-user ──

create table public.profiles (
  id                      uuid primary key references auth.users(id) on delete cascade,
  display_name            text check (char_length(display_name) <= 30),
  dob                     date,
  goals                   text[] not null default '{}',
  timezone                text,
  start_date              date,
  current_phase           text check (current_phase in ('foundation','build','refine','peak')),
  photo_consent_at        timestamptz,
  photo_mode              text check (photo_mode in ('cloud','local')),
  disclaimer_accepted_at  timestamptz,
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now(),
  -- Consent must exist before a photo mode can be set.
  constraint photo_mode_needs_consent check (photo_mode is null or photo_consent_at is not null)
);

create table public.assessment_responses (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users(id) on delete cascade,
  version       text not null,
  question_key  text not null,
  answer_value  jsonb not null,
  answered_at   timestamptz not null default now(),
  unique (user_id, question_key)
);

create table public.assessment_scores (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users(id) on delete cascade,
  dimension    text not null check (dimension in ('skin','fitness','grooming','diet','sleep','confidence','style')),
  score        int not null check (score between 0 and 40),
  band         text not null check (band in ('low','med','high')),
  computed_at  timestamptz not null default now(),
  unique (user_id, dimension)
);
comment on table public.assessment_scores is
  'Self-reported habit dimensions used only to choose modules. Never shown as a number, never an appearance rating.';

create table public.plans (
  id               uuid primary key,
  user_id          uuid not null references auth.users(id) on delete cascade,
  generated_at     timestamptz not null,
  arc_length_days  int not null default 90 check (arc_length_days = 90),
  ruleset_version  text not null,
  status           text not null check (status in ('active','archived'))
);
create index on public.plans (user_id, status, generated_at desc);

create table public.plan_phases (
  id          uuid primary key default gen_random_uuid(),
  plan_id     uuid not null references public.plans(id) on delete cascade,
  user_id     uuid not null references auth.users(id) on delete cascade,
  sort_order  smallint not null check (sort_order between 0 and 3),
  title       text not null,
  start_day   int not null,
  end_day     int not null check (end_day >= start_day),
  unique (plan_id, sort_order)
);

create table public.plan_modules (
  id                  uuid primary key default gen_random_uuid(),
  plan_id             uuid not null references public.plans(id) on delete cascade,
  user_id             uuid not null references auth.users(id) on delete cascade,
  module_slug         text not null,
  phase_order         smallint not null check (phase_order between 0 and 3),
  recommended_reason  text not null,
  unique (plan_id, module_slug)
);

create table public.daily_tasks (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null references auth.users(id) on delete cascade,
  plan_id            uuid references public.plans(id) on delete set null,
  task_template_key  text not null,
  date               date not null,
  status             text not null check (status in ('pending','done','skipped')),
  completed_at       timestamptz,
  unique (user_id, date, task_template_key)
);
create index on public.daily_tasks (user_id, date);

create table public.habit_streaks (
  id                   uuid primary key default gen_random_uuid(),
  user_id              uuid not null references auth.users(id) on delete cascade,
  habit_key            text not null,
  current_streak       int not null default 0 check (current_streak >= 0),
  longest_streak       int not null default 0 check (longest_streak >= 0),
  last_completed_date  date,
  freezes_remaining    int not null default 1 check (freezes_remaining between 0 and 3),
  grace_until          date,
  unique (user_id, habit_key)
);

create table public.progress_photos (
  id             uuid primary key,
  user_id        uuid not null references auth.users(id) on delete cascade,
  -- '<user_id>/<file>' in the private bucket, or 'local://<id>' for a photo
  -- that never leaves the device (only this reference is synced).
  storage_path   text not null,
  pose           text not null check (pose in ('front','side','face')),
  taken_on       date not null,
  milestone_day  smallint check (milestone_day in (0,30,60,90)),
  notes          text,
  created_at     timestamptz not null default now(),
  constraint storage_path_is_own_folder_or_local check (
    storage_path = 'local://' || id::text
    or storage_path like user_id::text || '/%'
  )
);
create index on public.progress_photos (user_id, taken_on);

create table public.milestone_checkins (
  id            uuid primary key,
  user_id       uuid not null references auth.users(id) on delete cascade,
  day           smallint not null check (day in (0,30,60,90)),
  self_ratings  jsonb not null,
  metrics       jsonb not null default '{}',
  reflection    text check (char_length(reflection) <= 600),
  photo_ids     uuid[] not null default '{}',
  completed_at  timestamptz not null default now(),
  unique (user_id, day)
);

create table public.achievements (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references auth.users(id) on delete cascade,
  achievement_key  text not null,
  title            text not null,
  earned_at        timestamptz not null default now(),
  metadata         jsonb not null default '{}',
  unique (user_id, achievement_key)
);

create table public.reminders (
  id        uuid primary key default gen_random_uuid(),
  user_id   uuid not null references auth.users(id) on delete cascade,
  type      text not null check (type in ('daily','photo','milestone')),
  schedule  jsonb not null,
  channel   text not null default 'local' check (channel in ('local')),
  enabled   boolean not null default true,
  unique (user_id, type)
);

-- ─────────────────────────────────────────────────────────────── triggers ──

-- 18+ by date of birth, enforced on the server as well as the client.
create or replace function public.enforce_adult_dob() returns trigger
language plpgsql as $$
begin
  if new.dob is not null and new.dob > (current_date - interval '18 years')::date then
    raise exception 'Ascension is for adults 18 and over.' using errcode = 'check_violation';
  end if;
  new.updated_at := now();
  return new;
end $$;

create trigger profiles_adult_dob
  before insert or update on public.profiles
  for each row execute function public.enforce_adult_dob();

-- A profile row exists from the moment an account does.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id) values (new.id) on conflict (id) do nothing;
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ──────────────────────────────────────────────────────────────────── RLS ──

alter table public.content_versions        enable row level security;
alter table public.modules                 enable row level security;
alter table public.task_templates          enable row level security;
alter table public.achievement_definitions enable row level security;
alter table public.profiles                enable row level security;
alter table public.assessment_responses    enable row level security;
alter table public.assessment_scores       enable row level security;
alter table public.plans                   enable row level security;
alter table public.plan_phases             enable row level security;
alter table public.plan_modules            enable row level security;
alter table public.daily_tasks             enable row level security;
alter table public.habit_streaks           enable row level security;
alter table public.progress_photos         enable row level security;
alter table public.milestone_checkins      enable row level security;
alter table public.achievements            enable row level security;
alter table public.reminders               enable row level security;

-- Content: readable by anyone signed in (or not); no write policy exists,
-- so only the service role / migrations can change it.
create policy "content readable" on public.content_versions        for select using (true);
create policy "content readable" on public.modules                 for select using (true);
create policy "content readable" on public.task_templates          for select using (true);
create policy "content readable" on public.achievement_definitions for select using (true);

create policy "own profile" on public.profiles
  for all to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- One owner-only policy per user table. Upserts need select+insert+update,
-- which "for all" covers.
do $$
declare t text;
begin
  foreach t in array array[
    'assessment_responses','assessment_scores','plans','daily_tasks',
    'habit_streaks','progress_photos','milestone_checkins','achievements','reminders'
  ] loop
    execute format(
      'create policy "own rows" on public.%I for all to authenticated
         using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
  end loop;
end $$;

-- Children of a plan: owner-only, and the parent plan must be theirs too.
create policy "own rows" on public.plan_phases for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and exists (select 1 from public.plans p where p.id = plan_id and p.user_id = auth.uid()));

create policy "own rows" on public.plan_modules for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and exists (select 1 from public.plans p where p.id = plan_id and p.user_id = auth.uid()));

-- A task may only point at the user's own plan.
create policy "task plan is own" on public.daily_tasks as restrictive for all to authenticated
  with check (plan_id is null or exists (select 1 from public.plans p where p.id = plan_id and p.user_id = auth.uid()));

-- ──────────────────────────────────────────────────────────────── storage ──

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('progress-photos', 'progress-photos', false, 5242880, array['image/jpeg'])
on conflict (id) do update set public = false;

-- Objects live at '<user_id>/<file>'. Access is only ever via signed URLs
-- minted for the owner; the bucket is never public.
create policy "photos: owner reads" on storage.objects for select to authenticated
  using (bucket_id = 'progress-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "photos: owner uploads" on storage.objects for insert to authenticated
  with check (bucket_id = 'progress-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "photos: owner updates" on storage.objects for update to authenticated
  using (bucket_id = 'progress-photos' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'progress-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "photos: owner deletes" on storage.objects for delete to authenticated
  using (bucket_id = 'progress-photos' and (storage.foldername(name))[1] = auth.uid()::text);
