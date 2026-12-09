import { describe, expect, it } from "vitest";
import { databaseStateFromStatus, healthReport, probeDatabase } from "./health";

const SECRET_ENV = {
  ANTHROPIC_API_KEY: "sk-ant-secret",
  STRIPE_SECRET_KEY: "sk_live_secret",
  WALLET_API_KEY: "apx_live_secret",
  NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
  SUPABASE_SERVICE_ROLE_KEY: "service-role-secret",
  VERCEL_GIT_COMMIT_SHA: "abc1234def56789",
};

describe("health report", () => {
  it("is booleans and status only, with the app up even when the database is down", () => {
    const report = healthReport({ env: SECRET_ENV, database: "down" });
    expect(report).toEqual({
      ok: true,
      app: "up",
      cixy: true,
      card: true,
      ixis: true,
      database: "down",
      commit: "abc1234def56",
    });
    const text = JSON.stringify(report);
    expect(text).not.toMatch(/secret|supabase|sk_|apx_|https?:/i);
  });

  it("reports flags off when the keys are missing and drops a commit that is not a sha", () => {
    const report = healthReport({
      env: { VERCEL_GIT_COMMIT_SHA: "https://github.com/org/repo/commit/abc" },
      database: "up",
    });
    expect(report.cixy).toBe(false);
    expect(report.card).toBe(false);
    expect(report.ixis).toBe(false);
    expect(report.commit).toBeNull();
    expect(report.database).toBe("up");
  });

  it("counts a free text provider as Cixy, without echoing the key", () => {
    const report = healthReport({
      env: { GEMINI_API_KEY: "gemini-secret", CLOUDFLARE_AI_ACCOUNT_ID: "short" },
      database: "up",
    });
    expect(report.cixy).toBe(true);
    expect(JSON.stringify(report)).not.toContain("gemini-secret");
    const cloudflareOnly = healthReport({
      env: {
        CLOUDFLARE_AI_ACCOUNT_ID: "a".repeat(32),
        CLOUDFLARE_AI_API_TOKEN: "cf-secret",
      },
      database: "up",
    });
    expect(cloudflareOnly.cixy).toBe(true);
  });

  it("treats an HTTP answer under 500 as reachable", () => {
    expect(databaseStateFromStatus(200)).toBe("up");
    expect(databaseStateFromStatus(401)).toBe("up");
    expect(databaseStateFromStatus(503)).toBe("down");
    expect(databaseStateFromStatus(null)).toBe("down");
  });

  it("returns down on a timeout or a missing url and never echoes the request", async () => {
    const calls: string[] = [];
    const down = await probeDatabase(
      { NEXT_PUBLIC_SUPABASE_URL: "https://db.example.test", SUPABASE_SERVICE_ROLE_KEY: "key" },
      (async () => {
        throw new Error("timeout");
      }) as typeof fetch,
    );
    expect(down).toBe("down");

    const up = await probeDatabase(
      { NEXT_PUBLIC_SUPABASE_URL: "https://db.example.test", NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon" },
      (async (input) => {
        calls.push(String(input));
        return new Response("[]", { status: 200 });
      }) as typeof fetch,
    );
    expect(up).toBe("up");
    expect(calls[0]).toContain("/rest/v1/pricing_tiers");
    expect(JSON.stringify(healthReport({ env: {}, database: up }))).not.toContain("db.example.test");
  });

  it("asks for the Lyrixis schema when it is not public", async () => {
    const seen: Array<Record<string, string>> = [];
    const probe = (async (_input: unknown, init?: RequestInit) => {
      seen.push((init?.headers ?? {}) as Record<string, string>);
      return new Response("[]", { status: 200 });
    }) as typeof fetch;
    const base = { NEXT_PUBLIC_SUPABASE_URL: "https://db.example.test", NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon" };
    await probeDatabase({ ...base, SUPABASE_DB_SCHEMA: "lyrixis" }, probe);
    await probeDatabase(base, probe);
    expect(seen[0]["accept-profile"]).toBe("lyrixis");
    expect(seen[1]["accept-profile"]).toBeUndefined();
  });
});
