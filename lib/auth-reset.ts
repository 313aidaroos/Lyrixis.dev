/** Supabase email OTP types. Recovery must not be verified as a magic-link email token. */
export type EmailOtpType = "signup" | "invite" | "magiclink" | "recovery" | "email_change" | "email";

export function verifyType(raw: string | null): EmailOtpType {
  if (raw === "recovery" || raw === "signup" || raw === "invite" || raw === "magiclink" || raw === "email_change") return raw;
  return "email";
}

/** After a recovery link, land on the new-password form and keep a safe next path. */
export function recoveryNext(raw: string | null): string {
  const next = raw && raw.startsWith("/") && !raw.startsWith("//") ? raw : "/dashboard";
  if (next.startsWith("/set-password")) {
    return next.includes("reset=1") ? next : `${next}${next.includes("?") ? "&" : "?"}reset=1`;
  }
  return `/set-password?reset=1&next=${encodeURIComponent(next)}`;
}

export const FORGOT_PASSWORD_HREF = "/login?mode=forgot";
