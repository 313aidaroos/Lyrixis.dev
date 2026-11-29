import { HttpError } from "@/lib/errors";

export const SERVICE_UPGRADE_MESSAGE = "Lyrixis is being upgraded and will be back shortly.";

const DOWN = /fetch failed|failed to fetch|ECONNRESET|ECONNREFUSED|ETIMEDOUT|ENOTFOUND|getaddrinfo|socket hang up|network|aborted|timeout|schema cache|could not connect|connection refused|database/i;

/** True when a signed-in page should show the upgrade notice instead of crashing. */
export function isDatabaseUnavailable(error: unknown): boolean {
  if (error instanceof HttpError) {
    if (error.status === 401 || error.status === 403 || error.status === 404 || error.status === 400) return false;
    if (error.status === 503) return true;
  }
  const message = error instanceof Error ? `${error.name} ${error.message}` : String(error ?? "");
  return DOWN.test(message);
}
