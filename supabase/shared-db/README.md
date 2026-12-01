# Lyrixis on the shared Ixis database

`lyrixis_schema.sql` is the migration pack (`supabase/migrations-pack`, files 01–13 and 15–19) aimed at schema `lyrixis`. It was applied to the Wallet project (`kzneeksminozmhnqaaun`) on 2026-12-01 as `lyrixis_shared_schema_20261201`. Free plan, nothing paid.

Changes from the pack, so it runs on a shared database:
- File 14 (Voices marketplace) is skipped. It and file 16 both create `voice_purchases`. Voices needs that table renamed before it can join.
- No `on_auth_user_created` trigger on `auth.users`, because that table holds every Apixis ID user. `requireUser()` in `lib/auth.ts` already creates the `lyrixis.users` row on first sign-in.
- The pack's `create index if not exists on ...` lines have no index name, which Postgres rejects. They are plain `create index on ...` here.
- `support_tickets` (used by `/api/support/intake`) was missing from the pack. It is added from `schema.sql`, service role only.
- `storage.objects` is not altered.

Result: 45 tables, RLS on all of them, 2 private buckets, nothing in `public` changed.

Old catalog and user data is still in the paused project `mkuvgkjakxkytscfvnkf`. It needs that project's backup.

To switch production (only after Awad's yes):
1. Wallet project > Data API > Exposed schemas: add `lyrixis`.
2. Vercel `lyrixis`, Production: Wallet `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY`, plus `SUPABASE_DB_SCHEMA=lyrixis` and `NEXT_PUBLIC_SUPABASE_DB_SCHEMA=lyrixis`.
3. Wallet project > Auth > Redirect URLs: `https://lyrixis.apixis.dev/**`.
4. Redeploy.
