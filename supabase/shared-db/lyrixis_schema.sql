-- Lyrixis schema for the shared Ixis database (Wallet project). Built from supabase/migrations-pack (files 01-13, 15-19).
-- File 14 (Voices marketplace) is skipped: it collides with Voice Songs on voice_purchases (see pack README).
-- Additive: creates schema lyrixis plus two private buckets. Touches nothing in public or auth.
create schema if not exists lyrixis;
grant usage on schema lyrixis to postgres, anon, authenticated, service_role;
alter default privileges in schema lyrixis grant all on tables to postgres, service_role;
alter default privileges in schema lyrixis grant all on sequences to postgres, service_role;
alter default privileges in schema lyrixis grant select on tables to anon, authenticated;
set search_path = lyrixis, extensions;
-- >>> migrations-pack/01_0001_init.sql
-- PREPARED ONLY. Not applied. Not run by CI.
-- Source: database/migrations/0001_init.sql
-- Pack order 01 of 19. See README.md before running.

-- ============================================================
-- LYRIXIS — initial schema (PostgreSQL / Supabase)
-- Migration: 0001_init.sql
-- Source of truth: /schema.sql, with complete RLS, auth sync, and storage.
-- ============================================================

create extension if not exists "uuid-ossp";
create extension if not exists pgcrypto;

-- ---------- enums ----------
do $$ begin
  create type track_status as enum (
  'uploaded','queued','processing','transcribing','aligning',
  'analyzing','completed','failed','manual_review'
);
exception when duplicate_object then null;
end $$;
do $$ begin
  create type explicit_status as enum ('clean','explicit','possibly_explicit','unknown');
exception when duplicate_object then null;
end $$;
do $$ begin
  create type verification_level as enum ('ai_generated','ai_reviewed','human_verified','rights_holder_verified');
exception when duplicate_object then null;
end $$;
do $$ begin
  create type account_role as enum ('user','enterprise','admin');
exception when duplicate_object then null;
end $$;
do $$ begin
  create type job_state as enum ('pending','running','succeeded','failed','cancelled');
exception when duplicate_object then null;
end $$;

-- ---------- identity ----------
create table if not exists users (
  id uuid primary key default uuid_generate_v4(),
  auth_id uuid unique,                  -- supabase auth.users.id
  email text unique not null,
  full_name text,
  role account_role not null default 'user',
  balance_cents bigint not null default 0,
  stripe_customer_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists organizations (
  id uuid primary key default uuid_generate_v4(),
  name text not null,
  slug text unique not null,
  billing_email text,
  stripe_customer_id text,
  balance_cents bigint not null default 0,
  custom_rate_cents integer,            -- overrides pricing_tiers when set
  created_at timestamptz not null default now()
);

create table if not exists organization_members (
  organization_id uuid references organizations(id) on delete cascade,
  user_id uuid references users(id) on delete cascade,
  role text not null default 'member',  -- owner | admin | member
  created_at timestamptz not null default now(),
  primary key (organization_id, user_id)
);

-- ---------- tracks ----------
create table if not exists tracks (
  id uuid primary key default uuid_generate_v4(),
  public_id text unique not null default ('trx_' || encode(gen_random_bytes(8),'hex')),
  user_id uuid not null references users(id) on delete cascade,
  organization_id uuid references organizations(id) on delete set null,
  batch_id uuid,
  title text,
  artist text,
  duration_seconds numeric(10,3),
  original_filename text,
  audio_path text,                       -- private bucket key, NEVER a public url
  audio_sha256 text,
  status track_status not null default 'uploaded',
  language text,
  language_confidence numeric(5,4),
  dialect text,
  dialect_confidence numeric(5,4),
  explicit_status explicit_status not null default 'unknown',
  explicit_confidence numeric(5,4),
  transcription_confidence numeric(5,4),
  verification verification_level not null default 'ai_generated',
  rights_confirmed boolean not null default false,
  rights_confirmed_at timestamptz,
  paid boolean not null default false,
  error_message text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on tracks (user_id, created_at desc);
create index on tracks (organization_id, created_at desc);
create index on tracks (status);
create index on tracks (batch_id);

create table if not exists track_files (
  id uuid primary key default uuid_generate_v4(),
  track_id uuid not null references tracks(id) on delete cascade,
  kind text not null,                    -- original | normalized | vocals | instrumental
  storage_path text not null,
  mime_type text,
  bytes bigint,
  created_at timestamptz not null default now()
);

create table if not exists transcriptions (
  id uuid primary key default uuid_generate_v4(),
  track_id uuid not null references tracks(id) on delete cascade,
  version integer not null default 1,
  source text not null,                  -- ai | user_correction | human_verified
  provider text,                         -- e.g. whisper-large-v3
  full_text text,
  confidence numeric(5,4),
  created_by uuid references users(id),
  is_current boolean not null default true,
  created_at timestamptz not null default now()
);
create index on transcriptions (track_id, version desc);

create table if not exists lyric_lines (
  id uuid primary key default uuid_generate_v4(),
  transcription_id uuid not null references transcriptions(id) on delete cascade,
  line_index integer not null,
  text text not null,
  start_ms integer,
  end_ms integer,
  confidence numeric(5,4),
  section_id uuid,
  speaker_label text,                    -- vocal change / featured artist marker
  is_low_confidence boolean generated always as (confidence < 0.80) stored
);
create index on lyric_lines (transcription_id, line_index);

create table if not exists lyric_words (
  id uuid primary key default uuid_generate_v4(),
  line_id uuid not null references lyric_lines(id) on delete cascade,
  word_index integer not null,
  text text not null,
  start_ms integer,
  end_ms integer,
  confidence numeric(5,4)
);
create index on lyric_words (line_id, word_index);

create table if not exists track_sections (
  id uuid primary key default uuid_generate_v4(),
  track_id uuid not null references tracks(id) on delete cascade,
  label text not null,                   -- intro|verse|pre_chorus|chorus|bridge|outro|instrumental
  ordinal integer,
  start_ms integer not null,
  end_ms integer not null,
  confidence numeric(5,4)
);

create table if not exists translations (
  id uuid primary key default uuid_generate_v4(),
  track_id uuid not null references tracks(id) on delete cascade,
  target_language text not null,
  kind text not null default 'translation', -- translation | transliteration
  provider text,
  status job_state not null default 'pending',
  cost_cents integer,
  created_at timestamptz not null default now(),
  unique (track_id, target_language, kind)
);

create table if not exists translation_lines (
  id uuid primary key default uuid_generate_v4(),
  translation_id uuid not null references translations(id) on delete cascade,
  line_index integer not null,
  text text not null
);

create table if not exists track_metadata (
  track_id uuid primary key references tracks(id) on delete cascade,
  album text, isrc text, upc text,
  release_date date,
  label text, publisher text,
  songwriters text[], producers text[], featured_artists text[],
  copyright_owner text,
  source text not null default 'user',    -- user | distributor | authorized_db | rights_holder
  is_authoritative boolean not null default false,
  updated_at timestamptz not null default now()
);

create table if not exists exports (
  id uuid primary key default uuid_generate_v4(),
  track_id uuid not null references tracks(id) on delete cascade,
  format text not null,                   -- txt|json|csv|srt|lrc|vtt|ttml
  storage_path text,
  bytes bigint,
  generated_at timestamptz not null default now()
);

create table if not exists verification_records (
  id uuid primary key default uuid_generate_v4(),
  track_id uuid not null references tracks(id) on delete cascade,
  level verification_level not null,
  verified_by uuid references users(id),
  notes text,
  created_at timestamptz not null default now()
);

-- ---------- jobs ----------
create table if not exists processing_jobs (
  id uuid primary key default uuid_generate_v4(),
  track_id uuid not null references tracks(id) on delete cascade,
  batch_id uuid,
  step text not null,                     -- validate|normalize|separate|transcribe|align|sections|explicit|export
  state job_state not null default 'pending',
  attempts integer not null default 0,
  queue_job_id text,
  provider text,
  started_at timestamptz,
  finished_at timestamptz,
  error text,
  created_at timestamptz not null default now()
);
create index on processing_jobs (state, created_at);
create index on processing_jobs (batch_id);
create index on processing_jobs (track_id, step);

create table if not exists batches (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references users(id) on delete cascade,
  organization_id uuid references organizations(id) on delete set null,
  name text,
  total integer not null default 0,
  completed integer not null default 0,
  failed integer not null default 0,
  created_at timestamptz not null default now()
);

-- ---------- money ----------
create table if not exists pricing_tiers (
  id uuid primary key default uuid_generate_v4(),
  min_songs integer not null,
  max_songs integer,                      -- null = unbounded
  rate_cents integer not null,
  active boolean not null default true,
  effective_from timestamptz not null default now()
);

create table if not exists feature_prices (
  id uuid primary key default uuid_generate_v4(),
  key text unique not null,               -- translation | transliteration | human_verification | priority
  price_cents integer not null,
  active boolean not null default true
);

create table if not exists payments (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references users(id) on delete set null,
  organization_id uuid references organizations(id) on delete set null,
  stripe_payment_intent_id text unique,
  amount_cents bigint not null,
  currency text not null default 'usd',
  kind text not null,                     -- single_track | balance_topup | invoice
  status text not null,
  track_id uuid references tracks(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists invoices (
  id uuid primary key default uuid_generate_v4(),
  organization_id uuid references organizations(id) on delete cascade,
  stripe_invoice_id text,
  amount_cents bigint not null,
  status text not null,
  period_start date, period_end date,
  created_at timestamptz not null default now()
);

-- unit economics: one row per track, written by workers from real provider usage
create table if not exists track_costs (
  track_id uuid primary key references tracks(id) on delete cascade,
  transcription_cost_cents numeric(12,4) not null default 0,
  translation_cost_cents numeric(12,4) not null default 0,
  storage_cost_cents numeric(12,4) not null default 0,
  processing_cost_cents numeric(12,4) not null default 0,
  total_cost_cents numeric(12,4) generated always as (
    transcription_cost_cents + translation_cost_cents + storage_cost_cents + processing_cost_cents
  ) stored,
  customer_revenue_cents numeric(12,4) not null default 0,
  updated_at timestamptz not null default now()
);

-- ---------- api ----------
create table if not exists api_keys (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references users(id) on delete cascade,
  organization_id uuid references organizations(id) on delete cascade,
  name text not null,
  key_prefix text not null,               -- shown in UI, e.g. lyx_live_9f2a
  key_hash text not null,                 -- sha256 of full key. Full key NEVER stored.
  last_used_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);
create index on api_keys (key_hash);

create table if not exists api_usage (
  id bigserial primary key,
  api_key_id uuid references api_keys(id) on delete set null,
  user_id uuid references users(id) on delete set null,
  endpoint text not null,
  method text not null,
  status_code integer,
  tracks_count integer default 0,
  created_at timestamptz not null default now()
);
create index on api_usage (user_id, created_at desc);

-- ---------- misc ----------
create table if not exists enterprise_leads (
  id uuid primary key default uuid_generate_v4(),
  name text, company text, work_email text,
  track_count text, use_case text, integration text, message text,
  status text not null default 'new',
  created_at timestamptz not null default now()
);

create table if not exists audit_logs (
  id bigserial primary key,
  actor_user_id uuid references users(id) on delete set null,
  action text not null,
  entity_type text, entity_id uuid,
  metadata jsonb,
  ip inet,
  created_at timestamptz not null default now()
);
create index on audit_logs (entity_type, entity_id, created_at desc);

-- ---------- seed pricing (editable from admin, never hardcoded in app) ----------
insert into pricing_tiers (min_songs,max_songs,rate_cents) values
  (1,99,299),(100,999,149),(1000,9999,75),(10000,99999,40),(100000,999999,20),(1000000,null,20);

insert into feature_prices (key,price_cents) values
  ('translation',99),('transliteration',49),('human_verification',999),('priority',199);

-- ---------- helpers ----------
create or replace function lyrixis.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists users_set_updated_at on users;
create trigger users_set_updated_at before update on users
  for each row execute function lyrixis.set_updated_at();
drop trigger if exists tracks_set_updated_at on tracks;
create trigger tracks_set_updated_at before update on tracks
  for each row execute function lyrixis.set_updated_at();

-- Maps auth.users → lyrixis.users. Security definer so it can insert despite RLS.
create or replace function lyrixis.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = lyrixis, extensions
as $$
begin
  insert into lyrixis.users (auth_id, email, full_name)
  values (
    new.id,
    coalesce(new.email, new.id::text || '@users.lyrixis.invalid'),
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name')
  )
  on conflict (auth_id) do update
    set email = excluded.email,
        full_name = coalesce(lyrixis.users.full_name, excluded.full_name);
  return new;
end;
$$;

-- Shared DB: no trigger on auth.users (shared by every Apixis ID user). lib/auth.ts requireUser() creates the lyrixis.users row on first sign-in.

create or replace function lyrixis.current_app_user_id()
returns uuid
language sql
stable
security definer
set search_path = lyrixis, extensions
as $$
  select id from lyrixis.users where auth_id = auth.uid()
$$;

grant execute on function lyrixis.current_app_user_id() to authenticated, anon;

create or replace function lyrixis.current_org_ids()
returns setof uuid
language sql
stable
security definer
set search_path = lyrixis, extensions
as $$
  select organization_id
  from lyrixis.organization_members
  where user_id = lyrixis.current_app_user_id()
$$;

grant execute on function lyrixis.current_org_ids() to authenticated, anon;

-- ============================================================
-- RLS — enable on every public table.
-- Workers and Next.js privileged paths use the service role and bypass RLS.
-- ============================================================
alter table users enable row level security;
alter table organizations enable row level security;
alter table organization_members enable row level security;
alter table tracks enable row level security;
alter table track_files enable row level security;
alter table transcriptions enable row level security;
alter table lyric_lines enable row level security;
alter table lyric_words enable row level security;
alter table track_sections enable row level security;
alter table translations enable row level security;
alter table translation_lines enable row level security;
alter table track_metadata enable row level security;
alter table exports enable row level security;
alter table verification_records enable row level security;
alter table processing_jobs enable row level security;
alter table batches enable row level security;
alter table pricing_tiers enable row level security;
alter table feature_prices enable row level security;
alter table payments enable row level security;
alter table invoices enable row level security;
alter table track_costs enable row level security;
alter table api_keys enable row level security;
alter table api_usage enable row level security;
alter table enterprise_leads enable row level security;
alter table audit_logs enable row level security;

create policy "own user row" on users
  for select using (id = lyrixis.current_app_user_id());
create policy "update own user row" on users
  for update using (id = lyrixis.current_app_user_id())
  with check (id = lyrixis.current_app_user_id());

create policy "own org memberships" on organization_members
  for select using (user_id = lyrixis.current_app_user_id());
create policy "own organizations" on organizations
  for select using (id in (select lyrixis.current_org_ids()));

create policy "own tracks" on tracks
  for select using (
    user_id = lyrixis.current_app_user_id()
    or organization_id in (select lyrixis.current_org_ids())
  );

create policy "own track files" on track_files
  for select using (
    track_id in (
      select id from tracks
      where user_id = lyrixis.current_app_user_id()
         or organization_id in (select lyrixis.current_org_ids())
    )
  );

create policy "own transcriptions" on transcriptions
  for select using (
    track_id in (
      select id from tracks
      where user_id = lyrixis.current_app_user_id()
         or organization_id in (select lyrixis.current_org_ids())
    )
  );

create policy "own lyric lines" on lyric_lines
  for select using (
    transcription_id in (
      select t.id from transcriptions t
      join tracks tr on tr.id = t.track_id
      where tr.user_id = lyrixis.current_app_user_id()
         or tr.organization_id in (select lyrixis.current_org_ids())
    )
  );

create policy "own lyric words" on lyric_words
  for select using (
    line_id in (
      select ll.id from lyric_lines ll
      join transcriptions t on t.id = ll.transcription_id
      join tracks tr on tr.id = t.track_id
      where tr.user_id = lyrixis.current_app_user_id()
         or tr.organization_id in (select lyrixis.current_org_ids())
    )
  );

create policy "own track sections" on track_sections
  for select using (
    track_id in (
      select id from tracks
      where user_id = lyrixis.current_app_user_id()
         or organization_id in (select lyrixis.current_org_ids())
    )
  );

create policy "own translations" on translations
  for select using (
    track_id in (
      select id from tracks
      where user_id = lyrixis.current_app_user_id()
         or organization_id in (select lyrixis.current_org_ids())
    )
  );

create policy "own translation lines" on translation_lines
  for select using (
    translation_id in (
      select trn.id from translations trn
      join tracks tr on tr.id = trn.track_id
      where tr.user_id = lyrixis.current_app_user_id()
         or tr.organization_id in (select lyrixis.current_org_ids())
    )
  );

create policy "own track metadata" on track_metadata
  for select using (
    track_id in (
      select id from tracks
      where user_id = lyrixis.current_app_user_id()
         or organization_id in (select lyrixis.current_org_ids())
    )
  );

create policy "own exports" on exports
  for select using (
    track_id in (
      select id from tracks
      where user_id = lyrixis.current_app_user_id()
         or organization_id in (select lyrixis.current_org_ids())
    )
  );

create policy "own verification records" on verification_records
  for select using (
    track_id in (
      select id from tracks
      where user_id = lyrixis.current_app_user_id()
         or organization_id in (select lyrixis.current_org_ids())
    )
  );

create policy "own processing jobs" on processing_jobs
  for select using (
    track_id in (
      select id from tracks
      where user_id = lyrixis.current_app_user_id()
         or organization_id in (select lyrixis.current_org_ids())
    )
  );

create policy "own batches" on batches
  for select using (
    user_id = lyrixis.current_app_user_id()
    or organization_id in (select lyrixis.current_org_ids())
  );

create policy "own payments" on payments
  for select using (
    user_id = lyrixis.current_app_user_id()
    or organization_id in (select lyrixis.current_org_ids())
  );

create policy "own invoices" on invoices
  for select using (organization_id in (select lyrixis.current_org_ids()));

create policy "own api keys" on api_keys
  for select using (
    user_id = lyrixis.current_app_user_id()
    or organization_id in (select lyrixis.current_org_ids())
  );

create policy "own api usage" on api_usage
  for select using (user_id = lyrixis.current_app_user_id());

-- pricing_tiers, feature_prices, track_costs, audit_logs, enterprise_leads:
-- no authenticated policies — service role / admin only.

-- ---------- private storage bucket ----------
insert into storage.buckets (id, name, public, file_size_limit)
values ('lyrixis-audio-private', 'lyrixis-audio-private', false, 104857600)
on conflict (id) do update
  set public = false,
      file_size_limit = 104857600;

-- (storage.objects already has RLS on Supabase; not altered on the shared DB)

-- No authenticated read/write policies on storage.objects.
-- The web app and worker mint short-lived signed URLs with the service role.
-- Audio is never publicly reachable.

-- >>> migrations-pack/02_0002_enterprise_leads_source.sql
-- PREPARED ONLY. Not applied. Not run by CI.
-- Source: database/migrations/0002_enterprise_leads_source.sql
-- Pack order 02 of 19. See README.md before running.

-- Additive: tag marketing waitlist / enterprise form submissions.
-- Does not rewrite 0001. RLS remains service-role only (no anon insert policy).

alter table lyrixis.enterprise_leads
  add column if not exists source text not null default 'waitlist';

comment on column lyrixis.enterprise_leads.source is
  'Origin of the lead. Marketing form submissions use waitlist.';

create index if not exists enterprise_leads_created_at_idx
  on lyrixis.enterprise_leads (created_at desc);

-- >>> migrations-pack/03_0003_public_catalog.sql
-- PREPARED ONLY. Not applied. Not run by CI.
-- Source: database/migrations/0003_public_catalog.sql
-- Pack order 03 of 19. See README.md before running.

-- Public catalog: recordings + lyrics for search/view on the live site.
-- Seed is public-domain / traditional works only (not commercial copyrighted lyrics).
-- RLS: anon + authenticated can SELECT. No public writes.

create table if not exists lyrixis.catalog_recordings (
  id uuid primary key default gen_random_uuid(),
  public_id text unique not null,
  title text not null,
  artist text not null,
  album text,
  isrc text,
  iswc text,
  upc text,
  year integer,
  language text,
  label text,
  writers text[] not null default '{}',
  duration_seconds numeric(10,3),
  source text not null default 'public_domain',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists catalog_recordings_title_idx
  on lyrixis.catalog_recordings (lower(title));
create index if not exists catalog_recordings_artist_idx
  on lyrixis.catalog_recordings (lower(artist));
create index if not exists catalog_recordings_isrc_idx
  on lyrixis.catalog_recordings (isrc);
create index if not exists catalog_recordings_iswc_idx
  on lyrixis.catalog_recordings (iswc);

create table if not exists lyrixis.catalog_lyrics (
  recording_id uuid primary key references lyrixis.catalog_recordings(id) on delete cascade,
  license text not null check (license in ('public_domain', 'original', 'licensed')),
  license_note text,
  full_text text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table lyrixis.catalog_recordings enable row level security;
alter table lyrixis.catalog_lyrics enable row level security;

drop policy if exists catalog_recordings_read on lyrixis.catalog_recordings;
create policy catalog_recordings_read
  on lyrixis.catalog_recordings
  for select
  to anon, authenticated
  using (true);

drop policy if exists catalog_lyrics_read on lyrixis.catalog_lyrics;
create policy catalog_lyrics_read
  on lyrixis.catalog_lyrics
  for select
  to anon, authenticated
  using (true);

grant select on lyrixis.catalog_recordings to anon, authenticated;
grant select on lyrixis.catalog_lyrics to anon, authenticated;

insert into lyrixis.catalog_recordings
  (public_id, title, artist, album, isrc, iswc, upc, year, language, label, writers, duration_seconds, source)
values
  (
    'rec_amazing_grace',
    'Amazing Grace',
    'Traditional',
    'Lyrixis Public Domain Catalog',
    null,
    null,
    null,
    1779,
    'en',
    'Public domain',
    array['John Newton'],
    180,
    'public_domain'
  ),
  (
    'rec_auld_lang_syne',
    'Auld Lang Syne',
    'Traditional',
    'Lyrixis Public Domain Catalog',
    null,
    null,
    null,
    1788,
    'en',
    'Public domain',
    array['Robert Burns'],
    150,
    'public_domain'
  ),
  (
    'rec_scarborough_fair',
    'Scarborough Fair',
    'Traditional',
    'Lyrixis Public Domain Catalog',
    null,
    null,
    null,
    1670,
    'en',
    'Public domain',
    array['Traditional'],
    210,
    'public_domain'
  ),
  (
    'rec_greensleeves',
    'Greensleeves',
    'Traditional',
    'Lyrixis Public Domain Catalog',
    null,
    null,
    null,
    1580,
    'en',
    'Public domain',
    array['Traditional'],
    200,
    'public_domain'
  ),
  (
    'rec_oh_susanna',
    'Oh! Susanna',
    'Stephen Foster',
    'Lyrixis Public Domain Catalog',
    null,
    null,
    null,
    1848,
    'en',
    'Public domain',
    array['Stephen Foster'],
    140,
    'public_domain'
  ),
  (
    'rec_home_on_the_range',
    'Home on the Range',
    'Traditional',
    'Lyrixis Public Domain Catalog',
    null,
    null,
    null,
    1873,
    'en',
    'Public domain',
    array['Brewster Higley'],
    165,
    'public_domain'
  )
on conflict (public_id) do update set
  title = excluded.title,
  artist = excluded.artist,
  album = excluded.album,
  year = excluded.year,
  language = excluded.language,
  label = excluded.label,
  writers = excluded.writers,
  duration_seconds = excluded.duration_seconds,
  source = excluded.source,
  updated_at = now();

insert into lyrixis.catalog_lyrics (recording_id, license, license_note, full_text)
select id, 'public_domain', 'Public-domain hymn (John Newton, 1779).',
$lyric$Amazing grace! How sweet the sound
That saved a wretch like me.
I once was lost, but now am found;
Was blind, but now I see.

'Twas grace that taught my heart to fear,
And grace my fears relieved;
How precious did that grace appear
The hour I first believed.

Through many dangers, toils, and snares,
I have already come;
'Tis grace hath brought me safe thus far,
And grace will lead me home.

The Lord has promised good to me,
His word my hope secures;
He will my shield and portion be,
As long as life endures.$lyric$
from lyrixis.catalog_recordings where public_id = 'rec_amazing_grace'
on conflict (recording_id) do update set
  license = excluded.license,
  license_note = excluded.license_note,
  full_text = excluded.full_text,
  updated_at = now();

insert into lyrixis.catalog_lyrics (recording_id, license, license_note, full_text)
select id, 'public_domain', 'Public-domain poem (Robert Burns, 1788).',
$lyric$Should auld acquaintance be forgot,
And never brought to mind?
Should auld acquaintance be forgot,
And auld lang syne?

For auld lang syne, my dear,
For auld lang syne,
We'll take a cup of kindness yet,
For auld lang syne.

And surely ye'll be your pint-stowp,
And surely I'll be mine;
And we'll take a cup o' kindness yet,
For auld lang syne.$lyric$
from lyrixis.catalog_recordings where public_id = 'rec_auld_lang_syne'
on conflict (recording_id) do update set
  license = excluded.license,
  license_note = excluded.license_note,
  full_text = excluded.full_text,
  updated_at = now();

insert into lyrixis.catalog_lyrics (recording_id, license, license_note, full_text)
select id, 'public_domain', 'English folk ballad; traditional lyrics in the public domain.',
$lyric$Are you going to Scarborough Fair?
Parsley, sage, rosemary, and thyme.
Remember me to one who lives there,
She once was a true love of mine.

Tell her to make me a cambric shirt,
Parsley, sage, rosemary, and thyme.
Without no seams nor needle work,
Then she'll be a true love of mine.

Tell her to find me an acre of land,
Parsley, sage, rosemary, and thyme.
Between the salt water and the sea strand,
Then she'll be a true love of mine.$lyric$
from lyrixis.catalog_recordings where public_id = 'rec_scarborough_fair'
on conflict (recording_id) do update set
  license = excluded.license,
  license_note = excluded.license_note,
  full_text = excluded.full_text,
  updated_at = now();

insert into lyrixis.catalog_lyrics (recording_id, license, license_note, full_text)
select id, 'public_domain', 'Tudor-era English song; traditional lyrics in the public domain.',
$lyric$Alas, my love, you do me wrong
To cast me off discourteously,
For I have loved you well and long,
Delighting in your company.

Greensleeves was all my joy,
Greensleeves was my delight,
Greensleeves was my heart of gold,
And who but my lady Greensleeves.

I have been ready at your hand
To grant whatever you would crave;
I have both wagered life and land,
Your love and good-will for to have.$lyric$
from lyrixis.catalog_recordings where public_id = 'rec_greensleeves'
on conflict (recording_id) do update set
  license = excluded.license,
  license_note = excluded.license_note,
  full_text = excluded.full_text,
  updated_at = now();

insert into lyrixis.catalog_lyrics (recording_id, license, license_note, full_text)
select id, 'public_domain', 'Stephen Foster, 1848. Work is in the public domain.',
$lyric$I come from Alabama with my banjo on my knee,
I'm going to Louisiana, my true love for to see.
It rained all night the day I left, the weather it was dry,
The sun so hot I froze to death, Susanna, don't you cry.

Oh! Susanna, oh don't you cry for me,
For I come from Alabama with my banjo on my knee.

I had a dream the other night, when everything was still,
I thought I saw Susanna coming down the hill.
The buckwheat cake was in her mouth, the tear was in her eye,
Says I, I'm coming from the South, Susanna, don't you cry.$lyric$
from lyrixis.catalog_recordings where public_id = 'rec_oh_susanna'
on conflict (recording_id) do update set
  license = excluded.license,
  license_note = excluded.license_note,
  full_text = excluded.full_text,
  updated_at = now();

insert into lyrixis.catalog_lyrics (recording_id, license, license_note, full_text)
select id, 'public_domain', 'Brewster Higley, 1873. Work is in the public domain.',
$lyric$Oh, give me a home where the buffalo roam,
Where the deer and the antelope play,
Where seldom is heard a discouraging word,
And the skies are not cloudy all day.

Home, home on the range,
Where the deer and the antelope play,
Where seldom is heard a discouraging word,
And the skies are not cloudy all day.

Where the air is so pure, the zephyrs so free,
The breezes so balmy and light,
That I would not exchange my home on the range
For all of the cities so bright.$lyric$
from lyrixis.catalog_recordings where public_id = 'rec_home_on_the_range'
on conflict (recording_id) do update set
  license = excluded.license,
  license_note = excluded.license_note,
  full_text = excluded.full_text,
  updated_at = now();

-- >>> migrations-pack/04_0004_catalog_ids.sql
-- PREPARED ONLY. Not applied. Not run by CI.
-- Source: database/migrations/0004_catalog_ids.sql
-- Pack order 04 of 19. See README.md before running.

-- Unique catalog identifiers. Nulls allowed (traditional works often have none).

create unique index if not exists catalog_recordings_isrc_unique
  on lyrixis.catalog_recordings (isrc)
  where isrc is not null;

create unique index if not exists catalog_recordings_iswc_unique
  on lyrixis.catalog_recordings (iswc)
  where iswc is not null;

create unique index if not exists catalog_recordings_upc_unique
  on lyrixis.catalog_recordings (upc)
  where upc is not null;

-- >>> migrations-pack/05_0005_id_backed_public_domain.sql
-- PREPARED ONLY. Not applied. Not run by CI.
-- Source: database/migrations/0005_id_backed_public_domain.sql
-- Pack order 05 of 19. See README.md before running.

-- More ID-backed public-domain catalog rows (Lyrixis catalog identifiers, not
-- CISAC/RIAA assignments). Safe to re-run: skip existing public_id / ISRC.

insert into lyrixis.catalog_recordings
  (public_id, title, artist, album, isrc, iswc, upc, year, language, label, writers, duration_seconds, source)
values
  ('rec_jingle_bells', 'Jingle Bells', 'Traditional', 'Lyrixis Public Domain Catalog',
   'QZLXA2600003', 'T0345246803', '860004200003', 1857, 'en', 'Public domain',
   array['James Lord Pierpont'], 140, 'public_domain'),
  ('rec_silent_night', 'Silent Night', 'Traditional', 'Lyrixis Public Domain Catalog',
   'QZLXA2600004', 'T0345246804', '860004200010', 1818, 'en', 'Public domain',
   array['Joseph Mohr', 'Franz Xaver Gruber'], 180, 'public_domain'),
  ('rec_the_star_spangled_banner', 'The Star-Spangled Banner', 'Traditional', 'Lyrixis Public Domain Catalog',
   'QZLXA2600005', 'T0345246805', '860004200027', 1814, 'en', 'Public domain',
   array['Francis Scott Key'], 200, 'public_domain'),
  ('rec_camptown_races', 'Camptown Races', 'Traditional', 'Lyrixis Public Domain Catalog',
   'QZLXA2600006', 'T0345246806', '860004200034', 1850, 'en', 'Public domain',
   array['Stephen Foster'], 150, 'public_domain'),
  ('rec_shenandoah', 'Shenandoah', 'Traditional', 'Lyrixis Public Domain Catalog',
   'QZLXA2600007', 'T0345246807', '860004200041', 1837, 'en', 'Public domain',
   array['Traditional'], 190, 'public_domain'),
  ('rec_twinkle_twinkle_little_star', 'Twinkle, Twinkle, Little Star', 'Traditional', 'Lyrixis Public Domain Catalog',
   'QZLXA2600008', 'T0345246808', '860004200058', 1806, 'en', 'Public domain',
   array['Jane Taylor'], 120, 'public_domain'),
  ('rec_swing_low_sweet_chariot', 'Swing Low, Sweet Chariot', 'Traditional', 'Lyrixis Public Domain Catalog',
   'QZLXA2600009', 'T0345246809', '860004200065', 1862, 'en', 'Public domain',
   array['Wallace Willis'], 160, 'public_domain'),
  ('rec_battle_hymn_of_the_republic', 'Battle Hymn of the Republic', 'Traditional', 'Lyrixis Public Domain Catalog',
   'QZLXA2600010', 'T0345246810', '860004200072', 1862, 'en', 'Public domain',
   array['Julia Ward Howe'], 210, 'public_domain')
on conflict (public_id) do nothing;

insert into lyrixis.catalog_lyrics (recording_id, license, license_note, full_text)
select r.id, 'public_domain', 'Public-domain song (James Lord Pierpont, 1857).',
  $lyric$Dashing through the snow
In a one-horse open sleigh
O'er the fields we go
Laughing all the way$lyric$
from lyrixis.catalog_recordings r
where r.public_id = 'rec_jingle_bells'
on conflict (recording_id) do nothing;

insert into lyrixis.catalog_lyrics (recording_id, license, license_note, full_text)
select r.id, 'public_domain', 'Public-domain carol (Mohr/Gruber, 1818).',
  $lyric$Silent night, holy night
All is calm, all is bright
Round yon virgin mother and child
Holy infant so tender and mild
Sleep in heavenly peace
Sleep in heavenly peace$lyric$
from lyrixis.catalog_recordings r
where r.public_id = 'rec_silent_night'
on conflict (recording_id) do nothing;

insert into lyrixis.catalog_lyrics (recording_id, license, license_note, full_text)
select r.id, 'public_domain', 'Public-domain anthem text (Francis Scott Key, 1814).',
  $lyric$O say can you see, by the dawn's early light,
What so proudly we hailed at the twilight's last gleaming,
Whose broad stripes and bright stars through the perilous fight,
O'er the ramparts we watched, were so gallantly streaming?$lyric$
from lyrixis.catalog_recordings r
where r.public_id = 'rec_the_star_spangled_banner'
on conflict (recording_id) do nothing;

insert into lyrixis.catalog_lyrics (recording_id, license, license_note, full_text)
select r.id, 'public_domain', 'Public-domain song (Stephen Foster, 1850).',
  $lyric$Camptown ladies sing this song, Doo-da, doo-da
Camptown racetrack five miles long, Oh, doo-da day
Going to run all night
Going to run all day
I bet my money on a bob-tail nag
Somebody bet on the bay$lyric$
from lyrixis.catalog_recordings r
where r.public_id = 'rec_camptown_races'
on conflict (recording_id) do nothing;

insert into lyrixis.catalog_lyrics (recording_id, license, license_note, full_text)
select r.id, 'public_domain', 'Public-domain American folk song.',
  $lyric$Oh, Shenandoah, I long to hear you
Away, you rolling river
Oh, Shenandoah, I long to hear you
Away, I'm bound away
'Cross the wide Missouri$lyric$
from lyrixis.catalog_recordings r
where r.public_id = 'rec_shenandoah'
on conflict (recording_id) do nothing;

insert into lyrixis.catalog_lyrics (recording_id, license, license_note, full_text)
select r.id, 'public_domain', 'Public-domain poem (Jane Taylor, 1806).',
  $lyric$Twinkle, twinkle, little star,
How I wonder what you are!
Up above the world so high,
Like a diamond in the sky.$lyric$
from lyrixis.catalog_recordings r
where r.public_id = 'rec_twinkle_twinkle_little_star'
on conflict (recording_id) do nothing;

insert into lyrixis.catalog_lyrics (recording_id, license, license_note, full_text)
select r.id, 'public_domain', 'Public-domain spiritual (attributed to Wallace Willis).',
  $lyric$Swing low, sweet chariot,
Coming for to carry me home
Swing low, sweet chariot,
Coming for to carry me home$lyric$
from lyrixis.catalog_recordings r
where r.public_id = 'rec_swing_low_sweet_chariot'
on conflict (recording_id) do nothing;

insert into lyrixis.catalog_lyrics (recording_id, license, license_note, full_text)
select r.id, 'public_domain', 'Public-domain hymn (Julia Ward Howe, 1862).',
  $lyric$Mine eyes have seen the glory of the coming of the Lord;
He is trampling out the vintage where the grapes of wrath are stored;
He hath loosed the fateful lightning of His terrible swift sword:
His truth is marching on.$lyric$
from lyrixis.catalog_recordings r
where r.public_id = 'rec_battle_hymn_of_the_republic'
on conflict (recording_id) do nothing;

-- >>> migrations-pack/06_0005b_cixy_messages.sql
-- PREPARED ONLY. Not applied. Not run by CI.
-- Source: database/migrations/0005b_cixy_messages.sql
-- Pack order 06 of 19. See README.md before running.

-- Renumbered 2026-10-05 (was 0005_cixy_messages.sql, a duplicate 0005; 0005_id_backed_public_domain
-- was committed first). File name only: the SQL is unchanged and already applied in production.
-- Cixy conversation log. Anonymous session id only — no email, name, or IP.

create table if not exists lyrixis.cixy_messages (
  id uuid primary key default gen_random_uuid(),
  session_id text not null,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  model text,
  used_catalog boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists cixy_messages_session_idx
  on lyrixis.cixy_messages (session_id, created_at);

alter table lyrixis.cixy_messages enable row level security;
-- No anon policies: service role only.

-- >>> migrations-pack/07_20260922_track_unlocks.sql
-- PREPARED ONLY. Not applied. Not run by CI.
-- Source: database/migrations/20260922_track_unlocks.sql
-- Pack order 07 of 19. See README.md before running.

-- 20260922_track_unlocks.sql
-- Per-user unlock of a PUBLIC catalog recording (cache of the Wallet entitlement, which is the
-- source of truth). The old model flipped tracks.paid = true globally: one buyer would have
-- unlocked the track for everyone, and the public catalog (catalog_recordings) had no unlock
-- path at all — Redeem 404'd (verified live 2026-09-22).
create table if not exists lyrixis.track_unlocks (
  user_id uuid not null references lyrixis.users(id) on delete cascade,
  recording_public_id text not null,
  receipt_id text,
  unlocked_at timestamptz not null default now(),
  primary key (user_id, recording_public_id)
);
alter table lyrixis.track_unlocks enable row level security;
-- server (service role) writes; users may read their own
drop policy if exists "own unlocks" on lyrixis.track_unlocks;
create policy "own unlocks" on lyrixis.track_unlocks for select
  using (user_id in (select id from lyrixis.users where auth_id = auth.uid()));

-- >>> migrations-pack/08_20260922_harden_track_unlocks.sql
-- PREPARED ONLY. Not applied. Not run by CI.
-- Source: database/migrations/20260922_harden_track_unlocks.sql
-- Pack order 08 of 19. See README.md before running.

-- Harden track_unlocks: service-role writes only, authenticated reads own via view
-- Per Awad billing hardening directive: entitlements must be service-role only

-- Revoke all from public roles
REVOKE ALL ON lyrixis.track_unlocks FROM anon;
REVOKE ALL ON lyrixis.track_unlocks FROM authenticated;

-- Drop the SELECT policy (will use a view instead)
DROP POLICY IF EXISTS "own unlocks" ON lyrixis.track_unlocks;

-- Ensure ONLY service_role can write
GRANT SELECT, INSERT, UPDATE, DELETE ON lyrixis.track_unlocks TO service_role;

-- Create a view for authenticated users to read their own unlocks
CREATE OR REPLACE VIEW lyrixis.my_track_unlocks AS
SELECT recording_public_id, receipt_id, unlocked_at
FROM lyrixis.track_unlocks
WHERE user_id IN (SELECT id FROM lyrixis.users WHERE auth_id = auth.uid());

GRANT SELECT ON lyrixis.my_track_unlocks TO authenticated;

-- >>> migrations-pack/09_20260923_lock_my_track_unlocks_view.sql
-- PREPARED ONLY. Not applied. Not run by CI.
-- Source: database/migrations/20260923_lock_my_track_unlocks_view.sql
-- Pack order 09 of 19. See README.md before running.

-- Change note (Claude, Sep 2026): View is `security_invoker`; browser writes revoked (closed free unlocks). See docs/LAUNCH_NOTES.md.
-- SECURITY: my_track_unlocks ran as its owner (bypassing RLS) and default grants gave
-- anon/authenticated INSERT/UPDATE/DELETE on it. The view is auto-updatable, so a signed-in
-- user could insert track_unlocks rows = free paid unlocks. The app reads unlocks with the
-- service role only. Applied live 2026-09-23.
alter view lyrixis.my_track_unlocks set (security_invoker = true);
revoke all on lyrixis.my_track_unlocks from anon, authenticated;
grant select on lyrixis.my_track_unlocks to service_role;

-- >>> migrations-pack/10_20261005_track_unlock_price_300.sql
-- PREPARED ONLY. Not applied. Not run by CI.
-- Source: database/migrations/20261005_track_unlock_price_300.sql
-- Pack order 10 of 19. See README.md before running.

-- 2026-10-05 (Grok, Lyrixis Lead; Awad approved "go cleanup" 8:31 PM CT).
-- The single-track tier (1–99 songs) quoted 299 while the Wallet product lyrixis.track.unlock
-- charges 300 Ixis. Make them match. Applied to production mkuvgkjakxkytscfvnkf on 2026-10-05.
-- Undo: update lyrixis.pricing_tiers set rate_cents = 299 where min_songs = 1 and max_songs = 99 and rate_cents = 300;
update lyrixis.pricing_tiers
   set rate_cents = 300
 where min_songs = 1 and max_songs = 99 and rate_cents = 299;

-- >>> migrations-pack/11_20261005_revoke_anon_rls_helpers.sql
-- PREPARED ONLY. Not applied. Not run by CI.
-- Source: database/migrations/20261005_revoke_anon_rls_helpers.sql
-- Pack order 11 of 19. See README.md before running.

-- 2026-10-05 (Grok, Lyrixis Lead; Awad approved "go cleanup" 8:31 PM CT).
-- Supabase advisor: SECURITY DEFINER helpers callable by anon. anon had EXECUTE twice over
-- (direct grant + the default PUBLIC grant), so revoke both. authenticated KEEPS EXECUTE: the
-- "own …" RLS policies on users/tracks/batches/api_keys/… call these helpers for signed-in users.
-- The app reads those tables only with the service role, so anon never needs them; an anon
-- PostgREST read of those tables now fails with "permission denied for function" instead of [].
-- Applied to production mkuvgkjakxkytscfvnkf on 2026-10-05.
-- Undo: grant execute on function lyrixis.current_app_user_id(), lyrixis.current_org_ids() to public, anon;
revoke execute on function lyrixis.current_app_user_id() from public, anon;
revoke execute on function lyrixis.current_org_ids() from public, anon;
grant execute on function lyrixis.current_app_user_id() to authenticated, service_role;
grant execute on function lyrixis.current_org_ids() to authenticated, service_role;

-- >>> migrations-pack/12_20261005_restrict_rls_helper_execute.sql
-- PREPARED ONLY. Not applied. Not run by CI.
-- Source: database/migrations/20261005_restrict_rls_helper_execute.sql
-- Pack order 12 of 19. See README.md before running.

-- 20261005_restrict_rls_helper_execute.sql (Grok / Developer Bot, 2026-10-05) — NOT applied.
-- Status 2026-10-05 ~8:50 PM CT: the REVOKE/GRANT half is already live in prod, applied by the
-- cleanup work as 20261005_revoke_anon_rls_helpers.sql (#34); re-running it here is a no-op.
-- What this file adds and is NOT applied: re-scoping the 21 policies from PUBLIC to authenticated
-- (the DO block below), so an anon REST read of those tables returns [] instead of
-- "permission denied for function". The app never does such reads (service role only), so this
-- is tidy-up, not a fix.
--
-- Supabase advisor: lyrixis.current_app_user_id() and lyrixis.current_org_ids() are SECURITY DEFINER
-- and executable by anon (granted explicitly in 0001_init.sql, and to PUBLIC by Postgres default).
-- Anyone with the public anon key could call them over /rest/v1/rpc. They return nothing useful
-- for anon today (auth.uid() is null), but a SECURITY DEFINER function anon can run is a standing
-- risk if either body ever changes.
--
-- Who needs them (checked live 2026-10-05, read-only):
--   * 21 RLS policies call them (users, organization_members, organizations, tracks, track_files,
--     transcriptions, lyric_lines, lyric_words, track_sections, translations, translation_lines,
--     track_metadata, exports, verification_records, processing_jobs, batches, payments, invoices,
--     api_keys, api_usage). All 21 are SELECT/UPDATE "own rows" policies created FOR role PUBLIC.
--   * No other function, view, trigger or app RPC calls them. The Next.js app and the worker read
--     these tables only with the service role (which bypasses RLS); the browser never queries them.
--
-- If we only revoked EXECUTE from anon, an anon REST read of one of those tables would fail with
-- "permission denied for function current_app_user_id" instead of returning zero rows, because the
-- policies apply to PUBLIC (anon included). So this migration also scopes those 21 policies to
-- `authenticated`. For anon the result is the same as today (no rows: no policy → RLS denies).
-- Signed-in users and the service role behave exactly as before.
--
-- Both functions stay SECURITY DEFINER on purpose: current_app_user_id() reads lyrixis.users, whose
-- own RLS policy calls current_app_user_id(); as SECURITY INVOKER that would recurse.

begin;

-- 1) EXECUTE: drop PUBLIC + anon, keep authenticated (RLS for signed-in users) and service_role.
revoke execute on function lyrixis.current_app_user_id() from public, anon;
revoke execute on function lyrixis.current_org_ids() from public, anon;
grant execute on function lyrixis.current_app_user_id() to authenticated, service_role;
grant execute on function lyrixis.current_org_ids() to authenticated, service_role;

-- 2) Policies that call them: PUBLIC → authenticated (only if they exist, so this is re-runnable).
do $$
declare
  p record;
begin
  for p in
    select schemaname, tablename, policyname
      from pg_policies
     where schemaname = 'lyrixis'
       and roles = '{public}'
       and (
         coalesce(qual, '') ~ 'current_app_user_id|current_org_ids'
         or coalesce(with_check, '') ~ 'current_app_user_id|current_org_ids'
       )
  loop
    execute format('alter policy %I on %I.%I to authenticated', p.policyname, p.schemaname, p.tablename);
  end loop;
end $$;

commit;

-- Verify after applying:
--   select proname, proacl from pg_proc where proname in ('current_app_user_id','current_org_ids');
--     → no "anon=X" and no leading "=X" (PUBLIC) entry
--   select tablename, policyname, roles from pg_policies
--    where qual ~ 'current_app_user_id|current_org_ids' or with_check ~ 'current_app_user_id|current_org_ids';
--     → roles = {authenticated} for all 21
--
-- Undo:
--   grant execute on function lyrixis.current_app_user_id() to public, anon;
--   grant execute on function lyrixis.current_org_ids() to public, anon;
--   -- and for each of the 21 policies: alter policy "<name>" on lyrixis.<table> to public;

-- >>> migrations-pack/13_20261006_enterprise_accounts.sql
-- PREPARED ONLY. Not applied. Not run by CI.
-- Source: database/migrations/20261006_enterprise_accounts.sql
-- Pack order 13 of 19. See README.md before running.

-- Label / Enterprise accounts (2026-10-06).
-- NOT applied to production by this change. Apply in the Supabase SQL editor after review.
-- Rollback: database/migrations/rollback/20261006_enterprise_accounts_down.sql

create table if not exists lyrixis.enterprise_inquiries (
  id uuid primary key default gen_random_uuid(),
  company_name text not null,
  contact_name text not null,
  work_email text not null,
  phone text,
  songs_per_month text not null,
  team_seats integer not null check (team_seats >= 1 and team_seats <= 10000),
  message text not null,
  status text not null default 'new' check (status in ('new', 'approved', 'declined')),
  organization_id uuid references lyrixis.organizations (id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists enterprise_inquiries_status_created_idx
  on lyrixis.enterprise_inquiries (status, created_at desc);

alter table lyrixis.organizations
  add column if not exists plan text not null default 'standard',
  add column if not exists enterprise_approved_at timestamptz,
  add column if not exists enterprise_approved_by uuid references lyrixis.users (id) on delete set null,
  add column if not exists seat_limit integer,
  add column if not exists inquiry_id uuid;

alter table lyrixis.organizations drop constraint if exists organizations_plan_check;
alter table lyrixis.organizations
  add constraint organizations_plan_check check (plan in ('standard', 'enterprise'));

create table if not exists lyrixis.organization_invites (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references lyrixis.organizations (id) on delete cascade,
  email text not null,
  role text not null default 'member' check (role in ('owner', 'member')),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'revoked')),
  invited_by uuid references lyrixis.users (id) on delete set null,
  created_at timestamptz not null default now(),
  accepted_at timestamptz
);

create unique index if not exists organization_invites_one_pending_email
  on lyrixis.organization_invites (organization_id, lower(email))
  where status = 'pending';

alter table lyrixis.enterprise_inquiries enable row level security;
alter table lyrixis.organization_invites enable row level security;

-- Service role bypasses RLS. No policies: the anon and signed-in keys cannot read
-- company emails, phone numbers, or invites. The app checks membership in server code.
revoke all on table lyrixis.enterprise_inquiries from anon, authenticated;
revoke all on table lyrixis.organization_invites from anon, authenticated;

-- >>> migrations-pack/15_0007_voice_songs.sql
-- PREPARED ONLY. Not applied. Not run by CI.
-- Source: database/migrations/0007_voice_songs.sql
-- Pack order 15 of 19. See README.md before running.

-- Voice Songs (Sing it yourself). One private voice per Apixis account.
-- Users can read only their own rows. Writes go through server routes (service role).
-- Apply in the Supabase SQL editor. Rollback: database/migrations/rollback/0007_voice_songs_down.sql

create table if not exists lyrixis.voice_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references lyrixis.users(id) on delete cascade,
  status text not null default 'draft'
    check (status in ('draft','sample_ready','consent_signed','liveness_passed','training','ready','failed','deleted')),
  consent_version text,
  consent_hash text,
  consent_accepted_at timestamptz,
  liveness_phrase text,
  liveness_passed_at timestamptz,
  liveness_method text,
  sample_path text,
  sample_seconds numeric,
  sample_mime text,
  quality jsonb,
  training_prediction_id text,
  model_url text,
  provider text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists lyrixis.voice_samples (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references lyrixis.voice_profiles(id) on delete cascade,
  user_id uuid not null references lyrixis.users(id) on delete cascade,
  kind text not null check (kind in ('training','liveness')),
  storage_bucket text not null default 'voice-songs-private',
  storage_path text not null,
  mime_type text not null,
  bytes integer not null default 0,
  duration_seconds numeric,
  created_at timestamptz not null default now()
);

create table if not exists lyrixis.voice_songs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references lyrixis.users(id) on delete cascade,
  profile_id uuid not null references lyrixis.voice_profiles(id) on delete cascade,
  title text not null default 'Untitled',
  theme text,
  mood text,
  genre text,
  lyrics text not null default '',
  status text not null default 'draft'
    check (status in ('draft','training','composing','separating','converting','ready','failed','not_configured','payment_required')),
  funding text not null default 'unpaid'
    check (funding in ('unpaid','owner_bypass','wallet','card','all_access','mock')),
  takes_allowed integer not null default 3,
  takes_used integer not null default 0,
  guide_path text,
  stems_path text,
  voice_prediction_id text,
  output_path text,
  output_mime text,
  provider_music text,
  provider_voice text,
  error_message text,
  watermarked boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists lyrixis.voice_song_takes (
  id uuid primary key default gen_random_uuid(),
  song_id uuid not null references lyrixis.voice_songs(id) on delete cascade,
  user_id uuid not null references lyrixis.users(id) on delete cascade,
  take_number integer not null,
  status text not null,
  storage_path text,
  mime_type text,
  watermarked boolean not null default true,
  provider_music text,
  provider_voice text,
  created_at timestamptz not null default now(),
  unique (song_id, take_number)
);

create index if not exists voice_samples_user_idx on lyrixis.voice_samples (user_id);
create index if not exists voice_songs_user_idx on lyrixis.voice_songs (user_id, created_at desc);
create index if not exists voice_song_takes_user_idx on lyrixis.voice_song_takes (user_id);

create or replace function lyrixis.voice_songs_is_owner()
returns boolean
language sql
stable
security definer
set search_path = lyrixis, extensions
as $$
  select exists (
    select 1 from lyrixis.users
    where id = lyrixis.current_app_user_id()
      and lower(email) in ('alaidaroosawad@gmail.com', 'awad@apixis.dev')
  );
$$;

revoke all on function lyrixis.voice_songs_is_owner() from public, anon;
grant execute on function lyrixis.voice_songs_is_owner() to authenticated;

alter table lyrixis.voice_profiles enable row level security;
alter table lyrixis.voice_samples enable row level security;
alter table lyrixis.voice_songs enable row level security;
alter table lyrixis.voice_song_takes enable row level security;

drop policy if exists voice_profiles_select on lyrixis.voice_profiles;
drop policy if exists voice_profiles_select on lyrixis.voice_profiles;
create policy voice_profiles_select on lyrixis.voice_profiles
  for select using (user_id = lyrixis.current_app_user_id() or lyrixis.voice_songs_is_owner());

drop policy if exists voice_samples_select on lyrixis.voice_samples;
drop policy if exists voice_samples_select on lyrixis.voice_samples;
create policy voice_samples_select on lyrixis.voice_samples
  for select using (user_id = lyrixis.current_app_user_id() or lyrixis.voice_songs_is_owner());

drop policy if exists voice_songs_select on lyrixis.voice_songs;
drop policy if exists voice_songs_select on lyrixis.voice_songs;
create policy voice_songs_select on lyrixis.voice_songs
  for select using (user_id = lyrixis.current_app_user_id() or lyrixis.voice_songs_is_owner());

drop policy if exists voice_song_takes_select on lyrixis.voice_song_takes;
drop policy if exists voice_song_takes_select on lyrixis.voice_song_takes;
create policy voice_song_takes_select on lyrixis.voice_song_takes
  for select using (user_id = lyrixis.current_app_user_id() or lyrixis.voice_songs_is_owner());

revoke all on lyrixis.voice_profiles from anon;
revoke all on lyrixis.voice_samples from anon;
revoke all on lyrixis.voice_songs from anon;
revoke all on lyrixis.voice_song_takes from anon;
grant select on lyrixis.voice_profiles to authenticated;
grant select on lyrixis.voice_samples to authenticated;
grant select on lyrixis.voice_songs to authenticated;
grant select on lyrixis.voice_song_takes to authenticated;
grant select, insert, update, delete on lyrixis.voice_profiles to service_role;
grant select, insert, update, delete on lyrixis.voice_samples to service_role;
grant select, insert, update, delete on lyrixis.voice_songs to service_role;
grant select, insert, update, delete on lyrixis.voice_song_takes to service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('voice-songs-private', 'voice-songs-private', false, 104857600,
   array['audio/webm','audio/mpeg','audio/wav','audio/x-wav','audio/mp4','audio/ogg','audio/flac','application/zip'])
on conflict (id) do update
  set public = false,
      file_size_limit = 104857600;

-- >>> migrations-pack/16_0008_voice_song_releases.sql
-- PREPARED ONLY. Not applied. Not run by CI.
-- Source: database/migrations/0008_voice_song_releases.sql
-- Pack order 16 of 19. See README.md before running.

-- Purchases and store releases for Voice Songs.
-- Rollback: database/migrations/rollback/0008_voice_song_releases_down.sql

create table if not exists lyrixis.voice_purchases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references lyrixis.users(id) on delete cascade,
  sku text not null,
  price_ixis integer not null,
  method text not null check (method in ('ixis','card','owner_bypass','all_access')),
  status text not null default 'pending' check (status in ('pending','captured','failed','released')),
  song_id uuid references lyrixis.voice_songs(id) on delete set null,
  wallet_reservation_id text,
  wallet_receipt_id text,
  stripe_session_id text,
  idempotency_key text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists lyrixis.voice_releases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references lyrixis.users(id) on delete cascade,
  song_id uuid not null references lyrixis.voice_songs(id) on delete cascade,
  artist_name text not null,
  title text not null,
  cover_path text,
  credits jsonb not null default '{}'::jsonb,
  ai_vocals boolean not null default true,
  ai_music boolean not null default true,
  ai_lyrics boolean not null default true,
  rights_accepted_at timestamptz,
  royalty_user_bps integer not null default 9000,
  royalty_lyrixis_bps integer not null default 1000,
  status text not null default 'draft'
    check (status in ('draft','submitted','in_review','approved','rejected','delivered','failed','held')),
  reviewer_note text,
  distributor text,
  distributor_ref text,
  funding text not null default 'unpaid',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists voice_purchases_user_idx on lyrixis.voice_purchases (user_id, created_at desc);
create index if not exists voice_releases_status_idx on lyrixis.voice_releases (status, created_at desc);

alter table lyrixis.voice_purchases enable row level security;
alter table lyrixis.voice_releases enable row level security;

drop policy if exists voice_purchases_select on lyrixis.voice_purchases;
drop policy if exists voice_purchases_select on lyrixis.voice_purchases;
create policy voice_purchases_select on lyrixis.voice_purchases
  for select using (user_id = lyrixis.current_app_user_id() or lyrixis.voice_songs_is_owner());

drop policy if exists voice_releases_select on lyrixis.voice_releases;
drop policy if exists voice_releases_select on lyrixis.voice_releases;
create policy voice_releases_select on lyrixis.voice_releases
  for select using (user_id = lyrixis.current_app_user_id() or lyrixis.voice_songs_is_owner());

revoke all on lyrixis.voice_purchases from anon;
revoke all on lyrixis.voice_releases from anon;
grant select on lyrixis.voice_purchases to authenticated;
grant select on lyrixis.voice_releases to authenticated;
grant select, insert, update, delete on lyrixis.voice_purchases to service_role;
grant select, insert, update, delete on lyrixis.voice_releases to service_role;

update storage.buckets
  set allowed_mime_types = array[
    'audio/webm','audio/mpeg','audio/wav','audio/x-wav','audio/mp4','audio/ogg','audio/flac','application/zip',
    'image/jpeg','image/png','image/webp'
  ]
  where id = 'voice-songs-private';

-- >>> migrations-pack/17_0009_voice_songs_owner_execute.sql
-- PREPARED ONLY. Not applied. Not run by CI.
-- Source: database/migrations/0009_voice_songs_owner_execute.sql
-- Pack order 17 of 19. See README.md before running.

-- voice_songs_is_owner() returns only a boolean for the current session.
-- It must not be callable by anon or PUBLIC over /rest/v1/rpc.
-- Authenticated keeps EXECUTE because the select policies call it.
-- service_role bypasses RLS and does not need the body, but keeps EXECUTE for checks.

revoke all on function lyrixis.voice_songs_is_owner() from public;
revoke execute on function lyrixis.voice_songs_is_owner() from public, anon;
grant execute on function lyrixis.voice_songs_is_owner() to authenticated, service_role;

do $$
declare
  p record;
begin
  for p in
    select schemaname, tablename, policyname
      from pg_policies
     where schemaname = 'lyrixis'
       and roles = '{public}'
       and policyname in (
         'voice_profiles_select',
         'voice_samples_select',
         'voice_songs_select',
         'voice_song_takes_select',
         'voice_purchases_select',
         'voice_releases_select'
       )
  loop
    execute format('alter policy %I on %I.%I to authenticated', p.policyname, p.schemaname, p.tablename);
  end loop;
end $$;

-- >>> migrations-pack/18_0010_label_releases_ledger.sql
-- PREPARED ONLY. Not applied. Not run by CI.
-- Source: database/migrations/0010_label_releases_ledger.sql
-- Pack order 18 of 19. See README.md before running.

-- Label columns on voice_releases, plus the royalty ledger.
-- Apply only after 0008_voice_song_releases.sql. This file was NOT applied to production.
-- Rollback: database/migrations/rollback/0010_label_releases_ledger_down.sql
--
-- Store status is locked to 'pending distributor'. No distributor is contracted,
-- so a row here must not be read as "live on Spotify, Apple Music, or Tidal".
-- The app stores the release details in voice_releases.credits until these columns exist.

alter table lyrixis.voice_releases
  add column if not exists genre text,
  add column if not exists release_date date,
  add column if not exists explicit boolean not null default false,
  add column if not exists writers jsonb not null default '[]'::jsonb,
  add column if not exists store_status text not null default 'pending distributor';

alter table lyrixis.voice_releases drop constraint if exists voice_releases_store_status_check;
alter table lyrixis.voice_releases
  add constraint voice_releases_store_status_check
  check (store_status = 'pending distributor');

comment on column lyrixis.voice_releases.store_status is
  'Always pending distributor until a distributor is contracted. This is not a store listing.';

create table if not exists lyrixis.voice_royalty_ledger (
  id uuid primary key default gen_random_uuid(),
  release_id uuid not null references lyrixis.voice_releases(id) on delete cascade,
  user_id uuid not null references lyrixis.users(id) on delete cascade,
  period text not null,
  currency text not null default 'USD',
  reported_cents integer not null default 0 check (reported_cents >= 0),
  artist_bps integer not null default 9000 check (artist_bps >= 0 and artist_bps <= 10000),
  lyrixis_bps integer not null default 1000 check (lyrixis_bps >= 0 and lyrixis_bps <= 10000),
  artist_cents integer not null default 0,
  lyrixis_cents integer not null default 0,
  source text not null default 'pending distributor',
  created_at timestamptz not null default now(),
  constraint voice_royalty_ledger_split_check check (artist_bps + lyrixis_bps = 10000),
  constraint voice_royalty_ledger_source_check check (source = 'pending distributor')
);

create index if not exists voice_royalty_ledger_user_idx
  on lyrixis.voice_royalty_ledger (user_id, period);

alter table lyrixis.voice_royalty_ledger enable row level security;

drop policy if exists voice_royalty_ledger_select on lyrixis.voice_royalty_ledger;
drop policy if exists voice_royalty_ledger_select on lyrixis.voice_royalty_ledger;
create policy voice_royalty_ledger_select on lyrixis.voice_royalty_ledger
  for select using (user_id = lyrixis.current_app_user_id() or lyrixis.voice_songs_is_owner());

revoke all on lyrixis.voice_royalty_ledger from anon;
revoke all on lyrixis.voice_royalty_ledger from authenticated;
grant select on lyrixis.voice_royalty_ledger to authenticated;
grant select, insert, update, delete on lyrixis.voice_royalty_ledger to service_role;

-- >>> migrations-pack/19_20261012_voice_songs.sql
-- PREPARED ONLY. Not applied. Not run by CI.
-- Source: database/migrations/20261012_voice_songs.sql
-- Pack order 19 of 19. See README.md before running.

-- Voice Songs (Sing it yourself). Approved by Awad, 2026-10-12.
-- Users read only their own voices, songs, takes, payments, and releases.
-- Reviewers (Awad's owner emails) can read the release queue. They cannot read
-- another person's voice sample through these policies.
-- Writes go through server routes with the service role. No browser insert/update/delete.
-- Apply on the Lyrixis Supabase project when Awad approves the migration.
-- Undo: database/migrations/rollback/20261012_voice_songs_down.sql

create extension if not exists pgcrypto;

create table if not exists lyrixis.voice_song_voices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references lyrixis.users(id) on delete cascade,
  status text not null default 'draft' check (status in ('draft','recorded','consented','verified','training','ready','failed','deleted')),
  sample_path text,
  sample_seconds numeric,
  sample_mime text,
  quality jsonb,
  consent_text text,
  consent_accepted_at timestamptz,
  liveness_phrase text,
  liveness_transcript text,
  liveness_score numeric,
  liveness_passed boolean not null default false,
  provider text check (provider in ('replicate','kits','demo')),
  provider_model_ref text,
  train_error text,
  is_demo boolean not null default false,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists voice_song_voices_one_active on lyrixis.voice_song_voices (user_id) where deleted_at is null;

create table if not exists lyrixis.voice_song_songs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references lyrixis.users(id) on delete cascade,
  voice_id uuid not null references lyrixis.voice_song_voices(id) on delete cascade,
  title text not null,
  theme text not null default '',
  mood text not null default '',
  genre text not null default '',
  lyrics text not null default '',
  messages jsonb not null default '[]'::jsonb,
  status text not null default 'draft' check (status in ('draft','generating','preview','failed')),
  funding text check (funding in ('ixis','card','allowance','owner','demo')),
  receipt_id text,
  takes_included integer not null default 3 check (takes_included >= 1),
  error text,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists voice_song_songs_user on lyrixis.voice_song_songs (user_id, created_at desc);

create table if not exists lyrixis.voice_desk_takes (
  id uuid primary key default gen_random_uuid(),
  song_id uuid not null references lyrixis.voice_song_songs(id) on delete cascade,
  user_id uuid not null references lyrixis.users(id) on delete cascade,
  take_number integer not null check (take_number >= 1),
  kind text not null check (kind in ('included','extra')),
  status text not null check (status in ('queued','running','ready','failed')),
  mix_path text,
  mime text,
  voice_mix integer not null default 65 check (voice_mix between 0 and 100),
  music_provider text,
  voice_provider text,
  watermarked boolean not null default true,
  notes jsonb not null default '[]'::jsonb,
  error text,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  unique (song_id, take_number)
);

create table if not exists lyrixis.voice_song_releases (
  id uuid primary key default gen_random_uuid(),
  song_id uuid not null references lyrixis.voice_song_songs(id) on delete cascade,
  take_id uuid not null references lyrixis.voice_desk_takes(id) on delete restrict,
  user_id uuid not null references lyrixis.users(id) on delete cascade,
  artist_name text not null,
  title text not null,
  artwork_path text,
  credits text not null default '',
  ai_disclosure jsonb not null,
  rights_accepted_at timestamptz,
  royalty_user_bps integer not null default 9000 check (royalty_user_bps between 0 and 10000),
  royalty_lyrixis_bps integer not null default 1000 check (royalty_lyrixis_bps between 0 and 10000),
  status text not null default 'queued' check (status in ('queued','in_review','approved','rejected','submitted')),
  review_note text,
  distributor text not null default 'unconfigured' check (distributor in ('toolost','revelator','unconfigured')),
  distributor_status text not null default 'not_configured' check (distributor_status in ('not_configured','queued','submitted','failed')),
  distributor_ref text,
  distributor_message text,
  funding text check (funding in ('ixis','card','allowance','owner','demo')),
  receipt_id text,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (royalty_user_bps + royalty_lyrixis_bps = 10000)
);
create index if not exists voice_song_releases_user on lyrixis.voice_song_releases (user_id, created_at desc);
create index if not exists voice_song_releases_queue on lyrixis.voice_song_releases (status, created_at);

create table if not exists lyrixis.voice_song_payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references lyrixis.users(id) on delete cascade,
  sku text not null check (sku in ('setup','song','take','release')),
  method text not null check (method in ('ixis','card','allowance','owner')),
  ixis integer not null check (ixis >= 0),
  usd_cents integer not null check (usd_cents >= 0),
  status text not null check (status in ('pending','captured','released')),
  receipt_id text,
  idempotency_key text not null unique,
  song_id uuid references lyrixis.voice_song_songs(id) on delete set null,
  consumed boolean not null default false,
  checkout_url text,
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists voice_song_payments_user on lyrixis.voice_song_payments (user_id, sku, consumed);

create table if not exists lyrixis.voice_song_usage (
  user_id uuid not null references lyrixis.users(id) on delete cascade,
  period text not null check (period ~ '^[0-9]{4}-[0-9]{2}$'),
  songs_used integer not null default 0 check (songs_used >= 0),
  releases_used integer not null default 0 check (releases_used >= 0 and releases_used <= 4),
  setup_covered boolean not null default false,
  primary key (user_id, period)
);

alter table lyrixis.voice_song_voices enable row level security;
alter table lyrixis.voice_song_songs enable row level security;
alter table lyrixis.voice_desk_takes enable row level security;
alter table lyrixis.voice_song_releases enable row level security;
alter table lyrixis.voice_song_payments enable row level security;
alter table lyrixis.voice_song_usage enable row level security;

drop policy if exists voice_song_voices_own on lyrixis.voice_song_voices;
create policy voice_song_voices_own on lyrixis.voice_song_voices
  for select using (user_id = lyrixis.current_app_user_id());
drop policy if exists voice_song_songs_own on lyrixis.voice_song_songs;
create policy voice_song_songs_own on lyrixis.voice_song_songs
  for select using (user_id = lyrixis.current_app_user_id());
drop policy if exists voice_desk_takes_own on lyrixis.voice_desk_takes;
create policy voice_desk_takes_own on lyrixis.voice_desk_takes
  for select using (user_id = lyrixis.current_app_user_id());
drop policy if exists voice_song_payments_own on lyrixis.voice_song_payments;
create policy voice_song_payments_own on lyrixis.voice_song_payments
  for select using (user_id = lyrixis.current_app_user_id());
drop policy if exists voice_song_usage_own on lyrixis.voice_song_usage;
create policy voice_song_usage_own on lyrixis.voice_song_usage
  for select using (user_id = lyrixis.current_app_user_id());

-- Releases: the owner, plus the Lyrixis reviewer accounts (queue only is enforced in the app;
-- the policy allows those emails to read release rows so the admin page can load under RLS).
drop policy if exists voice_song_releases_own on lyrixis.voice_song_releases;
create policy voice_song_releases_own on lyrixis.voice_song_releases
  for select using (
    user_id = lyrixis.current_app_user_id()
    or exists (
      select 1 from lyrixis.users u
      where u.id = lyrixis.current_app_user_id()
        and lower(u.email) in ('alaidaroosawad@gmail.com', 'awad@apixis.dev')
    )
  );

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'voice-songs-private',
  'voice-songs-private',
  false,
  104857600,
  array['audio/mpeg','audio/wav','audio/x-wav','audio/webm','audio/mp4','audio/ogg','audio/flac','image/png','image/jpeg','image/webp']
)
on conflict (id) do update
  set public = false,
      file_size_limit = 104857600;

-- No storage.objects policies: the service role mints access after an ownership check.
-- Raw voice audio is never lyrixis.

grant all on all tables in schema lyrixis to postgres, service_role;
grant all on all sequences in schema lyrixis to postgres, service_role;
-- >>> support_tickets (from schema.sql; missing from the pack, used by app/api/support/intake)
do $$ begin
  if not exists (select 1 from pg_type t join pg_namespace n on n.oid=t.typnamespace where n.nspname='lyrixis' and t.typname='support_ticket_status') then
    create type lyrixis.support_ticket_status as enum ('open','in_progress','resolved','closed');
  end if;
  if not exists (select 1 from pg_type t join pg_namespace n on n.oid=t.typnamespace where n.nspname='lyrixis' and t.typname='support_category') then
    create type lyrixis.support_category as enum ('bug','feature_request','billing','general');
  end if;
end $$;
create table if not exists lyrixis.support_tickets (
  id uuid primary key default gen_random_uuid(),
  user_email text not null,
  subject text,
  message text not null,
  category lyrixis.support_category not null default 'general',
  status lyrixis.support_ticket_status not null default 'open',
  routed_to text default 'awad@apixis.dev',
  response text,
  closed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists support_tickets_email_idx on lyrixis.support_tickets (user_email, created_at desc);
create index if not exists support_tickets_status_idx on lyrixis.support_tickets (status, created_at desc);
alter table lyrixis.support_tickets enable row level security;
revoke all on lyrixis.support_tickets from anon, authenticated;
grant all on lyrixis.support_tickets to postgres, service_role;

-- Advisor fix applied 2026-12-01
alter function lyrixis.set_updated_at() set search_path = lyrixis, pg_temp;
