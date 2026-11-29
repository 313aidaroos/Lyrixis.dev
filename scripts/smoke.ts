/**
 * Public smoke checks against a running Lyrixis site.
 *
 *   npx tsx scripts/smoke.ts https://lyrixis.apixis.dev
 *   npx tsx scripts/smoke.ts https://lyrixis.apixis.dev --write
 *
 * Default is read-only. --write posts one waitlist row with a smoke+…@lyrixis.apixis.dev address.
 * Sign-in, card payment, password reset, billing, and Voice Songs stay manual. See docs/LAUNCH_CHECKLIST.md.
 */

export type SmokeResult = { name: string; ok: boolean; detail: string };

type FetchLike = typeof fetch;

function join(base: string, path: string): string {
  return `${base.replace(/\/$/, "")}${path}`;
}

async function getJson(fetchImpl: FetchLike, url: string): Promise<{ status: number; json: unknown; text: string }> {
  const response = await fetchImpl(url, { headers: { accept: "application/json" } });
  const text = await response.text();
  let json: unknown = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }
  return { status: response.status, json, text };
}

export async function runPublicSmoke(base: string, fetchImpl: FetchLike = fetch, write = false): Promise<SmokeResult[]> {
  const results: SmokeResult[] = [];

  const health = await getJson(fetchImpl, join(base, "/api/health"));
  const healthBody = health.json as { ok?: boolean; app?: string; database?: string } | null;
  const leaked = /https?:\/\/|sk_|apx_|service_role|supabase\.co/i.test(health.text);
  results.push({
    name: "health",
    ok: health.status === 200 && healthBody?.ok === true && healthBody.app === "up" && !leaked,
    detail: health.status === 200 ? `database ${healthBody?.database ?? "missing"}` : `HTTP ${health.status}`,
  });

  const home = await fetchImpl(join(base, "/"));
  results.push({ name: "home", ok: home.status === 200, detail: `HTTP ${home.status}` });

  const catalogPage = await fetchImpl(join(base, "/catalog"));
  results.push({ name: "catalog page", ok: catalogPage.status === 200, detail: `HTTP ${catalogPage.status}` });

  const catalog = await getJson(fetchImpl, join(base, "/api/catalog?q=amazing"));
  const catalogOk =
    catalog.status === 200 ||
    (catalog.status === 503 && typeof (catalog.json as { error?: { message?: string } } | null)?.error?.message === "string");
  results.push({
    name: "catalog search",
    ok: catalogOk,
    detail: `HTTP ${catalog.status}`,
  });

  const prices = await getJson(fetchImpl, join(base, "/api/pricing/tiers"));
  const priceBody = prices.json as { prices?: unknown; tiers?: unknown } | null;
  results.push({
    name: "pricing",
    ok: prices.status === 200 && (Array.isArray(priceBody?.prices) || Array.isArray(priceBody?.tiers)),
    detail: `HTTP ${prices.status}`,
  });

  const login = await fetchImpl(join(base, "/login?mode=forgot"));
  results.push({ name: "forgot password page", ok: login.status === 200, detail: `HTTP ${login.status}` });

  if (write) {
    const email = `smoke+${Date.now()}@lyrixis.apixis.dev`;
    const response = await fetchImpl(join(base, "/api/waitlist"), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: "Launch smoke", email, message: "Automated launch smoke. Safe to delete." }),
    });
    results.push({
      name: "waitlist write",
      ok: response.status === 201,
      detail: `HTTP ${response.status} ${email}`,
    });
  }

  return results;
}

async function main() {
  const args = process.argv.slice(2).filter((arg) => arg !== "--write");
  const write = process.argv.includes("--write");
  const base = args[0] || "https://lyrixis.apixis.dev";
  const results = await runPublicSmoke(base, fetch, write);
  for (const row of results) {
    console.log(`${row.ok ? "ok" : "FAIL"}  ${row.name}  ${row.detail}`);
  }
  if (results.some((row) => !row.ok)) process.exit(1);
}

const isDirect = process.argv[1] && /smoke\.ts$/.test(process.argv[1]);
if (isDirect) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
