# Lyrixis migration pack

Prepared SQL for moving Lyrixis into its own Postgres schema inside a shared Supabase project (the Socixis project). **Nothing here has been applied.** CI does not run these files. Do not paste them until the owner says so.

The originals stay in `database/migrations/`. These copies are the run set. `create table`, `create index`, and enum types are guarded so a second run does not fail on objects that already exist. Policies and triggers are dropped first, then created again.

## Run order

| File | What it is |
|---|---|
| `01_0001_init.sql` | Core app tables, including `users` and `tracks`. |
| `02_0002_enterprise_leads_source.sql` | Lead source column. |
| `03_0003_public_catalog.sql` | Public catalog. |
| `04_0004_catalog_ids.sql` | Catalog id helpers. |
| `05_0005_id_backed_public_domain.sql` | Public-domain catalog rows. |
| `06_0005b_cixy_messages.sql` | Cixy message log. |
| `07_20260922_track_unlocks.sql` | Per-user song unlocks. |
| `08_20260922_harden_track_unlocks.sql` | Service-role writes on unlocks. |
| `09_20260923_lock_my_track_unlocks_view.sql` | Stops the unlock view from bypassing row security. |
| `10_20261005_track_unlock_price_300.sql` | Song price 300 Ixis. |
| `11_20261005_revoke_anon_rls_helpers.sql` | Revoke helper execute from anon. |
| `12_20261005_restrict_rls_helper_execute.sql` | Helper execute stays on authenticated and service role. |
| `13_20261006_enterprise_accounts.sql` | Company inquiries and invites. |
| `14_0006_lyrixis_voices.sql` | **Voices marketplace only.** Not required for lyrics or Voice Songs. |
| `15_0007_voice_songs.sql` | First Voice Songs family (`voice_profiles`, `voice_songs`). |
| `16_0008_voice_song_releases.sql` | Releases plus a `voice_purchases` table for Voice Songs. |
| `17_0009_voice_songs_owner_execute.sql` | Owner read on that family. |
| `18_0010_label_releases_ledger.sql` | Label columns and `voice_royalty_ledger`. |
| `19_20261012_voice_songs.sql` | Second Voice Songs family (`voice_song_voices`, `voice_song_songs`, `voice_song_payments`, `voice_song_releases`). |

## Checks before you run

**0006 is Voices-only.** Skip `14_0006_lyrixis_voices.sql` if this database is not hosting the Voices marketplace. It is a large separate set of tables.

**0010 / label releases ledger.** Before `18_0010_label_releases_ledger.sql`, look for `voice_releases.genre`, `voice_releases.store_status`, and the table `voice_royalty_ledger`. The file uses `add column if not exists` and `create table if not exists`, and it drops its check constraint before adding it again. If those objects already match production, you can skip the file. The ledger is not a store listing. `store_status` stays `pending distributor`.

**Two Voice Songs families both stay.**

- Family A is files 15–18: `voice_profiles`, `voice_songs`, `voice_song_takes`, and the Voice Songs `voice_purchases` / `voice_releases` rows.
- Family B is file 19: `voice_song_voices`, `voice_song_songs`, `voice_desk_takes`, `voice_song_payments`, `voice_song_usage`, `voice_song_releases`.

Do not drop one because the other exists. The app still has code for both.

**Name collision.** File 14 (Voices) and file 16 (Voice Songs) both create a table named `voice_purchases`, with different columns. `create table if not exists` will keep whichever was created first and will not reshape it. Do not run both in the same schema until one of those tables is renamed. Lyrics and the 2026-10-12 Voice Songs desk do not need the Voices `voice_purchases` table.

## Targeting a schema that is not `public`

The SQL as copied uses `public.` names, matching the current app. To land it in `lyrixis` instead:

1. In the Supabase SQL editor, before the pack:

```sql
create schema if not exists lyrixis;
grant usage on schema lyrixis to postgres, anon, authenticated, service_role;
grant all on all tables in schema lyrixis to postgres, service_role;
alter default privileges in schema lyrixis grant all on tables to postgres, service_role;
alter default privileges in schema lyrixis grant select on tables to anon, authenticated;
```

2. The pack does not `set search_path` by itself, because a session setting would not stick for the API. Two ways to aim the statements at `lyrixis`:

- Run each file with `set search_path to lyrixis, public;` in that same SQL session, and replace the `public.` prefixes in that run with `lyrixis.`. `public` must stay on the path so `auth.uid()` and extensions still resolve. A one-shot `set schema lyrixis` is not enough: later unqualified names and explicit `public.` prefixes would miss `lyrixis`.
- Or keep the tables in `public` until a reviewed rewrite of the prefixes. Do not mix both.

3. Supabase API settings: Project Settings → Data API → Exposed schemas. Add `lyrixis` next to `public` and `graphql_public`. Until it is exposed, the client gets an error that the schema is not in the API.

4. App code reads an optional schema name and otherwise stays on `public`:

- Server and service role: `SUPABASE_DB_SCHEMA` (for example `lyrixis`)
- Browser: `NEXT_PUBLIC_SUPABASE_DB_SCHEMA` with the same value, because the browser bundle only inlines `NEXT_PUBLIC_` names

Both are unset in this repo. Unset means `public`. Set them in the Vercel project for Lyrixis only after the tables exist in that schema and the schema is exposed. `scripts/backfill-world-agents.ts` only lists Auth users. It does not query Lyrixis tables, so it does not need this schema name.

The clients that pass `db: { schema }` are `lib/supabase/admin.ts`, `lib/supabase/server.ts`, `lib/supabase/middleware.ts`, `lib/supabase/client.ts`, and the catalog anon client. Auth calls (Apixis ID, password reset) stay on the `auth` schema and do not move.

## What the operator must set, and only then

| Name | Where | Value |
|---|---|---|
| `SUPABASE_DB_SCHEMA` | Vercel, Lyrixis project, Production (and Preview if Preview uses the shared database) | `lyrixis` |
| `NEXT_PUBLIC_SUPABASE_DB_SCHEMA` | Same | `lyrixis` |
| Exposed schemas | Supabase → Project Settings → Data API | include `lyrixis` |

Do not set these to move off `public` until this pack has been applied there. This change does not set them.
