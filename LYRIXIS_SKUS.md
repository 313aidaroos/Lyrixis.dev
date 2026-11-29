# Lyrixis SKUs for the Apixis Wallet catalog

**Company:** Lyrixis (https://lyrixis.apixis.dev)
**Contact:** lyrixis@apixis.dev
**Currency:** Ixis (100 Ixis = $1)
**Updated:** 2026-11-29

These are the live product keys. The older underscore names (`lyrixis_track_unlock`, `lyrixis_starter_monthly`, `lyrixis_pro_monthly`, `lyrixis_enterprise_monthly`, `lyrixis_export_custom`) are not the catalog.

| SKU | Price | What the person gets |
|---|---|---|
| `lyrixis.track.unlock` | $3 / 300 Ixis, one time | One song: synced lyrics, playback, corrections, TXT, SRT, LRC, JSON. |
| `lyrixis.voice.setup` | $5 / 500 Ixis, one time | One private model of the person's own voice. |
| `lyrixis.voice.song` | $6 / 600 Ixis, one time | One song in that voice, 3 takes. |
| `lyrixis.voice.take` | 100 Ixis, Ixis only | One extra take after the three included. |
| `lyrixis.voice.release` | $9 / 900 Ixis, one time | One release request. Store status stays **pending distributor**. Master royalties the distributor reports are 90% artist / 10% Lyrixis. This does not put a song on Spotify, Apple Music, or Tidal. |
| `lyrixis.all_access.monthly` | $30 / 3,000 Ixis each month | Unlimited song lyrics, the voice model, 4 voice songs, and 1 release each month. Renews monthly. Cancel anytime; it stays on until the end of the paid month. |

Label / Enterprise has no SKU and no fixed price. It is Contact sales.

The app also treats an existing Wallet entitlement named `lyrixis.all_access`, `lyrixis.all-access`, or `lyrixis.plan.monthly` as All-Access. Register `lyrixis.all_access.monthly` as the current monthly product. Keep the older keys only if they are already on someone's account.

Voice-song Ixis checkout stays closed until those Wallet products are registered and `VOICE_SONGS_PAYMENTS=live`. The $3 song unlock (`lyrixis.track.unlock`) is the one that redeems today.
