/**
 * Customer prices locked in code. Used when the pricing table cannot be read.
 * 100 Ixis = $1. Release store status stays pending distributor.
 */
import {
  ALL_ACCESS_MONTHLY_IXIS,
  ALL_ACCESS_MONTHLY_USD,
  TRACK_UNLOCK_IXIS,
  TRACK_UNLOCK_SKU,
  TRACK_UNLOCK_USD,
} from "@/lib/ixis-pricing";
import {
  ROYALTY_LYRIXIS_BPS,
  ROYALTY_USER_BPS,
  VOICE_RELEASE_IXIS,
  VOICE_RELEASE_SKU,
  VOICE_RELEASE_USD,
  VOICE_SETUP_IXIS,
  VOICE_SETUP_SKU,
  VOICE_SETUP_USD,
  VOICE_SONG_IXIS,
  VOICE_SONG_SKU,
  VOICE_SONG_USD,
  VOICE_TAKE_IXIS,
  VOICE_TAKE_SKU,
} from "@/lib/voice-songs/pricing";

export const ALL_ACCESS_SKU = "lyrixis.all_access.monthly";

export type LockedPrice = {
  id: string;
  name: string;
  sku: string | null;
  usd: number | null;
  ixis: number | null;
  interval?: "month";
  store?: "pending distributor";
  royalties?: "90/10";
  contact?: "sales";
};

export function lockedPriceList(): LockedPrice[] {
  return [
    { id: "song", name: "One song", sku: TRACK_UNLOCK_SKU, usd: TRACK_UNLOCK_USD, ixis: TRACK_UNLOCK_IXIS },
    { id: "voice-setup", name: "Voice setup", sku: VOICE_SETUP_SKU, usd: VOICE_SETUP_USD, ixis: VOICE_SETUP_IXIS },
    { id: "voice-song", name: "Voice song", sku: VOICE_SONG_SKU, usd: VOICE_SONG_USD, ixis: VOICE_SONG_IXIS },
    { id: "extra-take", name: "Extra take", sku: VOICE_TAKE_SKU, usd: null, ixis: VOICE_TAKE_IXIS },
    {
      id: "release",
      name: "Release",
      sku: VOICE_RELEASE_SKU,
      usd: VOICE_RELEASE_USD,
      ixis: VOICE_RELEASE_IXIS,
      store: "pending distributor",
      royalties: ROYALTY_USER_BPS === 9000 && ROYALTY_LYRIXIS_BPS === 1000 ? "90/10" : "90/10",
    },
    {
      id: "all-access",
      name: "Lyrixis All-Access",
      sku: ALL_ACCESS_SKU,
      usd: ALL_ACCESS_MONTHLY_USD,
      ixis: ALL_ACCESS_MONTHLY_IXIS,
      interval: "month",
    },
    { id: "label", name: "Label / Enterprise", sku: null, usd: null, ixis: null, contact: "sales" },
  ];
}

export function staticSongTier(): { min_songs: number; max_songs: null; rate_ixis: number } {
  return { min_songs: 1, max_songs: null, rate_ixis: TRACK_UNLOCK_IXIS };
}
