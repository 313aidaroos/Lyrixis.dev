# Lyrixis launch checklist

Site: https://lyrixis.apixis.dev

Do these in order. Do not paste secret values into git. Set them in the dashboards named below.

## 1. Vercel — project `lyrixis`, environment Production

| Name | Value to point at |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | The Lyrixis Supabase project URL (or the shared project URL after cutover). |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | That project's anon key. |
| `SUPABASE_SERVICE_ROLE_KEY` | That project's service role key. Server only. |
| `APP_URL` | `https://lyrixis.apixis.dev` |
| `NEXT_PUBLIC_APP_URL` | `https://lyrixis.apixis.dev` |
| `APIXIS_WALLET_API_URL` | `https://wallet.apixis.dev` |
| `WALLET_API_KEY` | This site's `apx_live_…` key from the Wallet lead. |
| `APIXIS_CLIENT_ID` | `lyrixis` |
| `ANTHROPIC_API_KEY` | Cixy. Leave unset only if Cixy should stay off. |
| `TRANSCRIPTION_API_KEY` | Whisper. Required before a real upload can finish. |
| `TRANSCRIPTION_PROVIDER` | `whisper_v3` |
| `STRIPE_SECRET_KEY` | Card checkout. Leave unset and card stays off. |
| `STRIPE_WEBHOOK_SECRET` | Signing secret for the webhook below. |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | Optional. Checkout does not use it. Leave unset. |
| `SUPABASE_DB_SCHEMA` | Leave unset (`public`) until the migration pack is applied to another schema. |
| `NEXT_PUBLIC_SUPABASE_DB_SCHEMA` | Same as `SUPABASE_DB_SCHEMA`, and only then. |

Redeploy Production after saving. Do not change Preview unless Preview should hit the same database.

## 2. Stripe

Dashboard → Developers → Webhooks → Add endpoint.

- URL: `https://lyrixis.apixis.dev/api/checkout/webhook`
- Events: `checkout.session.completed`
- Copy the signing secret into Vercel as `STRIPE_WEBHOOK_SECRET`.

Card checkout uses `STRIPE_SECRET_KEY` on the server. There is no Price ID env var. Amounts are set in code ($3 song, $30 a month All-Access).

## 3. Supabase Auth — redirect allowlist

Authentication → URL configuration.

- Site URL: `https://lyrixis.apixis.dev`
- Redirect URLs, add each of these (the code appends `?next=…`, and Supabase matches the path):

  - `https://lyrixis.apixis.dev/auth/callback`
  - `http://localhost:3000/auth/callback` (local only)

Those are the Supabase redirects in the code:

- `app/login/actions.ts` magic link and password reset (`emailRedirectTo` / `redirectTo`)
- `app/api/auth/magic-link/route.ts` (`emailRedirectTo`)
- `scripts/generate_signin.mjs` (admin magic link)

## 4. Apixis Wallet — not Supabase

Register this callback with the Wallet (Apixis ID), not in the Supabase redirect list:

- `https://lyrixis.apixis.dev/auth/apixis/callback`

The return host for Buy Ixis is `https://lyrixis.apixis.dev` (`origin=lyrixis`, default return `https://lyrixis.apixis.dev/dashboard`).

## 5. Public smoke script

From this repo, with Node:

```bash
npx tsx scripts/smoke.ts https://lyrixis.apixis.dev
```

That checks health, the home page, `/catalog`, catalog search, pricing, and the forgot-password page. It does not write.

One waitlist row, only when you mean it:

```bash
npx tsx scripts/smoke.ts https://lyrixis.apixis.dev --write
```

The address looks like `smoke+<time>@lyrixis.apixis.dev`. Delete that lead afterward if you do not want it.

## 6. Manual checks after cutover

Do these signed in. The script cannot do them.

1. Health: `curl https://lyrixis.apixis.dev/api/health` is 200, `app` is `up`, and the body has no URL and no key.
2. Catalog search: open `/catalog`, search `amazing`. Results, or the line "Catalog is temporarily unavailable." Never a stack trace.
3. Waitlist: the `--write` step above, or the form on `/waitlist`.
4. Apixis ID: `/login` → Log in with Apixis ID → land on `/dashboard`.
5. One song, Ixis: open a catalog song, Redeem 300 Ixis. The Wallet confirms it. Open `/billing` and see the row and a printable receipt.
6. One song, card: Pay by card on that song. Stripe opens. After pay, `/billing` links to the Stripe receipt. If card is still off, the page says checkout is coming soon and Ixis still works.
7. Password reset: `/login?mode=forgot`, use an existing Lyrixis email (not the Apixis ID password). Open the mail, set a new password on `/set-password`.
8. Billing: `/billing` lists payments, and All-Access shows a next renewal only when a card subscription is on the account.
9. Voice Songs: `/voice-songs` → record → consent → lyrics → preview. If the music keys are missing, the page says not configured. Do not expect a store release. Status stays pending distributor.

## 7. Do not do these tomorrow

- Do not run `supabase/migrations-pack/` until you have decided the schema and read its README.
- Do not turn on auto-dub. Pricing is not signed off.
- Do not close PR #16 as part of launch. Voice Songs does not replace that release wizard.
