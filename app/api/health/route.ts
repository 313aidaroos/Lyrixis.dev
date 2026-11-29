import { healthReport, probeDatabase } from "@/lib/health";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Public. 200 while this process is up, even if the database is down. */
export async function GET() {
  const database = await probeDatabase(process.env);
  const body = healthReport({ env: process.env, database });
  return Response.json(body, { headers: { "cache-control": "no-store" } });
}
