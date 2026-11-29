import { describe, expect, it } from "vitest";
import { searchCatalog } from "@/services/catalog";
import { HttpError } from "./errors";
import { lockedPriceList, staticSongTier } from "./locked-prices";
import { isDatabaseUnavailable, SERVICE_UPGRADE_MESSAGE } from "./service-down";

describe("locked prices when the database is down", () => {
  it("matches the launch price list", () => {
    const byId = Object.fromEntries(lockedPriceList().map((row) => [row.id, row]));
    expect(byId.song).toMatchObject({ usd: 3, ixis: 300, sku: "lyrixis.track.unlock" });
    expect(byId["voice-setup"]).toMatchObject({ usd: 5, ixis: 500 });
    expect(byId["voice-song"]).toMatchObject({ usd: 6, ixis: 600 });
    expect(byId["extra-take"]).toMatchObject({ usd: null, ixis: 100 });
    expect(byId.release).toMatchObject({ usd: 9, ixis: 900, store: "pending distributor", royalties: "90/10" });
    expect(byId["all-access"]).toMatchObject({ usd: 30, ixis: 3000, interval: "month", sku: "lyrixis.all_access.monthly" });
    expect(byId.label.contact).toBe("sales");
    expect(staticSongTier().rate_ixis).toBe(300);
  });
});

describe("database unavailable", () => {
  it("shows the upgrade message for connection failures and not for a signed-out user", () => {
    expect(SERVICE_UPGRADE_MESSAGE).toMatch(/being upgraded/);
    expect(isDatabaseUnavailable(new TypeError("fetch failed"))).toBe(true);
    expect(isDatabaseUnavailable(new HttpError(503, "catalog_unavailable", "down"))).toBe(true);
    expect(isDatabaseUnavailable(new HttpError(401, "unauthorized", "Sign in to continue."))).toBe(false);
    expect(isDatabaseUnavailable(new Error("Enter a title"))).toBe(false);
    expect(isDatabaseUnavailable(new Error('relation "tracks" does not exist in database'))).toBe(false);
    expect(isDatabaseUnavailable(new Error("new row violates row-level security policy"))).toBe(false);
    expect(isDatabaseUnavailable(new Error("connect ECONNREFUSED 10.0.0.1:5432"))).toBe(true);
  });

  it("answers catalog search with 503 when Supabase is not configured", async () => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    try {
      await searchCatalog("grace");
      throw new Error("expected catalog to fail");
    } catch (error) {
      expect(error).toBeInstanceOf(HttpError);
      expect((error as HttpError).status).toBe(503);
      expect((error as HttpError).message).toMatch(/temporarily unavailable/);
    } finally {
      if (url) process.env.NEXT_PUBLIC_SUPABASE_URL = url;
      if (key) process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = key;
    }
  });
});
