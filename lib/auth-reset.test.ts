import { readFileSync } from "fs";
import path from "path";
import { describe, expect, it } from "vitest";
import { recoveryNext, verifyType } from "./auth-reset";

describe("password reset", () => {
  it("verifies a recovery link as recovery, not as a magic-link email token", () => {
    expect(verifyType("recovery")).toBe("recovery");
    expect(verifyType("magiclink")).toBe("magiclink");
    expect(verifyType(null)).toBe("email");
    expect(verifyType("nope")).toBe("email");
  });

  it("sends a recovery session to the new-password form", () => {
    expect(recoveryNext(null)).toBe("/set-password?reset=1&next=%2Fdashboard");
    expect(recoveryNext("/tracks/trx_1")).toBe("/set-password?reset=1&next=%2Ftracks%2Ftrx_1");
    expect(recoveryNext("//evil.example")).toBe("/set-password?reset=1&next=%2Fdashboard");
    expect(recoveryNext("/set-password?next=%2Fupload")).toBe("/set-password?next=%2Fupload&reset=1");
  });

  it("puts a Forgot password link on every sign-in surface", () => {
    const root = path.resolve(__dirname, "..");
    const files = [
      "components/LoginForm.tsx",
      "components/AuthForm.tsx",
      "components/SignInWithApixis.tsx",
      "components/voice-songs/bits.tsx",
      "components/voice-songs/client.tsx",
      "components/SiteFooter.tsx",
      "components/SiteNav.tsx",
      "components/AppNav.tsx",
      "app/signup/page.tsx",
      "app/voices/layout.tsx",
      "app/voices/[slug]/license/page.tsx",
      "app/how-to/page.tsx",
      "feed-client/FeedView.tsx",
      "public/index.html",
    ];
    for (const file of files) {
      expect(readFileSync(path.join(root, file), "utf8"), file).toContain("Forgot password");
    }
  });
});
