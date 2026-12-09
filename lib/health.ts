/**
 * Public health report. Booleans and status words only. Never a secret, a host, or a URL.
 */

import { cixyLlmReady } from "./ai/cixy-llm";
import { getSupabaseDbSchema } from "./env";

export type HealthDatabase = "up" | "down";

export type HealthReport = {
  ok: true;
  app: "up";
  cixy: boolean;
  card: boolean;
  ixis: boolean;
  database: HealthDatabase;
  commit: string | null;
};

const SHA = /^[0-9a-f]{7,40}$/i;

export function healthCommit(env: Record<string, string | undefined>): string | null {
  const raw = (env.VERCEL_GIT_COMMIT_SHA ?? env.GITHUB_SHA ?? "").trim();
  return SHA.test(raw) ? raw.slice(0, 12) : null;
}

export function healthFlags(env: Record<string, string | undefined>): Pick<HealthReport, "cixy" | "card" | "ixis"> {
  return {
    cixy: cixyLlmReady(env),
    card: Boolean(env.STRIPE_SECRET_KEY?.trim()),
    ixis: Boolean((env.WALLET_API_KEY ?? env.APIXIS_WALLET_API_KEY)?.trim()),
  };
}

export function healthReport(input: {
  env: Record<string, string | undefined>;
  database: HealthDatabase;
}): HealthReport {
  return {
    ok: true,
    app: "up",
    ...healthFlags(input.env),
    database: input.database,
    commit: healthCommit(input.env),
  };
}

/** Any HTTP answer under 500 means the database API answered. Timeouts and 5xx are down. */
export function databaseStateFromStatus(status: number | null): HealthDatabase {
  if (status === null || status >= 500) return "down";
  return "up";
}

export async function probeDatabase(
  env: Record<string, string | undefined>,
  fetchImpl: typeof fetch = fetch,
  timeoutMs = 1500,
): Promise<HealthDatabase> {
  const url = env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  const key = (env.SUPABASE_SERVICE_ROLE_KEY ?? env.NEXT_PUBLIC_SUPABASE_ANON_KEY)?.trim();
  if (!url || !key || !url.startsWith("https://")) return "down";
  const schema = getSupabaseDbSchema(env);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetchImpl(`${url}/rest/v1/pricing_tiers?select=min_songs&limit=1`, {
      headers: {
        apikey: key,
        authorization: `Bearer ${key}`,
        accept: "application/json",
        // On the shared Ixis database the tables live in a non-public schema.
        ...(schema === "public" ? {} : { "accept-profile": schema }),
      },
      signal: controller.signal,
      cache: "no-store",
    });
    return databaseStateFromStatus(response.status);
  } catch {
    return "down";
  } finally {
    clearTimeout(timer);
  }
}
