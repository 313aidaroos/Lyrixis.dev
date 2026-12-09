import { describe, expect, it } from "vitest";
import { CIXY_SYSTEM_PROMPT, CIXY_SYSTEM_PROMPT_FREE } from "../cixy-prompt";
import { CIXY_CORE } from "../apixis-cixy";

describe("Lyrixis Cixy prompt", () => {
  it("starts with the shared family core v2", () => {
    expect(CIXY_SYSTEM_PROMPT.startsWith(CIXY_CORE)).toBe(true);
    expect(CIXY_SYSTEM_PROMPT).toContain("specialized here as Lyrixis's native AI");
    expect(CIXY_SYSTEM_PROMPT).toContain(
      "Nexxis is now called Ominixis — same product, the marketplace and transaction layer for the Apixis AI economy.",
    );
    expect(CIXY_SYSTEM_PROMPT).toContain(
      "Every Ixis site takes card AND Ixis, and lets you buy Ixis right on the site through Apixis Wallet. Where card checkout or on-site Ixis top-up isn't working on this site yet, it's coming soon.",
    );
    expect(CIXY_SYSTEM_PROMPT.toLowerCase()).not.toContain("card coming soon");
  });

  it("has no religious content outside Halaxis (Awad lock 2026-10-04)", () => {
    expect(CIXY_SYSTEM_PROMPT).not.toMatch(
      /salaam|salam|insha|alhamdulillah|bismillah|halal|haram|prayer|ramadan|hijri|\beid\b|jumu|suhoor|iftar|mawlid|muslim|islam|scholar|riba|alcohol|pork|gambl/i,
    );
  });

  it("states the 2026-10-06 plans without naming a card processor", () => {
    expect(CIXY_SYSTEM_PROMPT).toContain("$30");
    expect(CIXY_SYSTEM_PROMPT).toContain("3,000 Ixis");
    expect(CIXY_SYSTEM_PROMPT).toContain("300 Ixis");
    expect(CIXY_SYSTEM_PROMPT).toContain("Coming soon");
    expect(CIXY_SYSTEM_PROMPT).toContain("awad@apixis.dev");
    expect(CIXY_SYSTEM_PROMPT).toContain("Apixis Wallet");
    expect(CIXY_SYSTEM_PROMPT).toContain("1,000 free Ixis in the shared Apixis Wallet");
    expect(CIXY_SYSTEM_PROMPT).not.toMatch(/\$2\.99|test mode|stripe/i);
    expect(CIXY_SYSTEM_PROMPT).not.toMatch(/takes no card/i);
  });

  it("gives free models the same rules in a shorter prompt", () => {
    expect(CIXY_SYSTEM_PROMPT.length).toBeGreaterThan(6000);
    expect(CIXY_SYSTEM_PROMPT_FREE.length).toBeLessThan(4800);
    expect(CIXY_SYSTEM_PROMPT_FREE.length).toBeLessThan(CIXY_SYSTEM_PROMPT.length);
    expect(CIXY_SYSTEM_PROMPT_FREE.startsWith(CIXY_CORE)).toBe(true);
    expect(CIXY_SYSTEM_PROMPT_FREE).toContain("specialized here as Lyrixis's native AI");
    expect(CIXY_SYSTEM_PROMPT_FREE).toContain("$30");
    expect(CIXY_SYSTEM_PROMPT_FREE).toContain("3,000 Ixis");
    expect(CIXY_SYSTEM_PROMPT_FREE).toContain("300 Ixis");
    expect(CIXY_SYSTEM_PROMPT_FREE).toContain("1,000 free Ixis");
    expect(CIXY_SYSTEM_PROMPT_FREE).toContain("Ominixis");
    expect(CIXY_SYSTEM_PROMPT_FREE).not.toMatch(/gain staging/i);
    expect(CIXY_SYSTEM_PROMPT_FREE).not.toMatch(/stripe/i);
  });
});
