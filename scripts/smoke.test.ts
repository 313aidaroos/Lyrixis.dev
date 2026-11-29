import { describe, expect, it } from "vitest";
import { runPublicSmoke } from "./smoke";

describe("public smoke", () => {
  it("accepts a healthy site and a catalog that is temporarily down", async () => {
    const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith("/api/health")) {
        return new Response(JSON.stringify({ ok: true, app: "up", cixy: false, card: false, ixis: true, database: "up", commit: null }), { status: 200 });
      }
      if (url.endsWith("/api/catalog?q=amazing")) {
        return new Response(JSON.stringify({ error: { code: "catalog_unavailable", message: "The catalog is temporarily unavailable. Please try again shortly." } }), { status: 503 });
      }
      if (url.endsWith("/api/pricing/tiers")) {
        return new Response(JSON.stringify({ source: "static", tiers: [{ min_songs: 1, max_songs: null, rate_ixis: 300 }], prices: [] }), { status: 200 });
      }
      if (url.endsWith("/api/waitlist")) {
        expect(init?.method).toBe("POST");
        return new Response(JSON.stringify({ ok: true }), { status: 201 });
      }
      return new Response("ok", { status: 200 });
    }) as typeof fetch;

    const rows = await runPublicSmoke("https://lyrixis.apixis.dev", fetchImpl, true);
    expect(rows.every((row) => row.ok)).toBe(true);
    expect(rows.map((row) => row.name)).toContain("waitlist write");
  });

  it("fails when health leaks a host", async () => {
    const fetchImpl = (async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith("/api/health")) {
        return new Response(JSON.stringify({ ok: true, app: "up", database: "https://db.supabase.co" }), { status: 200 });
      }
      if (url.includes("/api/pricing")) return new Response(JSON.stringify({ tiers: [] }), { status: 200 });
      if (url.includes("/api/catalog")) return new Response(JSON.stringify({ results: [] }), { status: 200 });
      return new Response("ok", { status: 200 });
    }) as typeof fetch;
    const rows = await runPublicSmoke("https://lyrixis.apixis.dev", fetchImpl, false);
    expect(rows.find((row) => row.name === "health")?.ok).toBe(false);
  });
});
