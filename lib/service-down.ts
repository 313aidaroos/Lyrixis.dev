import { HttpError } from "@/lib/errors";

export const SERVICE_UPGRADE_MESSAGE = "Lyrixis is being upgraded and will be back shortly.";

// Connection-level failures only. Plain query, RLS, or validation errors are real bugs and must surface.
const DOWN = /fetch failed|failed to fetch|ECONNRESET|ECONNREFUSED|ETIMEDOUT|ENOTFOUND|EAI_AGAIN|getaddrinfo|socket hang up|network ?error|connect timeout|request timed out|could not connect|connection refused|connection terminated|project is paused|PGRST002|AbortError|TimeoutError/i;

/**
 * True when a signed-in page should show the upgrade notice instead of crashing.
 * Every match is logged server-side so a real outage (or a misclassified bug) stays visible in logs.
 */
export function isDatabaseUnavailable(error: unknown): boolean {
  let down = false;
  if (error instanceof HttpError) {
    if (error.status === 401 || error.status === 403 || error.status === 404 || error.status === 400) return false;
    if (error.status === 503) down = true;
  }
  const message = error instanceof Error ? `${error.name} ${error.message}` : String(error ?? "");
  if (!down) down = DOWN.test(message);
  if (down && typeof window === "undefined") console.error("[service-down]", message.slice(0, 300));
  return down;
}
