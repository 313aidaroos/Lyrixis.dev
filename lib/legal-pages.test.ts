import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (p: string) => readFileSync(p, "utf8");

describe("legal pages", () => {
  const shared = read("components/LegalPage.tsx");

  it("names the operator, place and contact once, for every page", () => {
    expect(shared).toContain('LEGAL_ENTITY = "Apixis Dev LLC"');
    expect(shared).toContain('LEGAL_PLACE = "Peoria, Illinois"');
    expect(shared).toContain('LEGAL_EMAIL = "lyrixis@apixis.dev"');
    expect(shared).toContain("In force. Counsel review is ongoing.");
    expect(shared).not.toContain("Draft, pending legal review");
  });

  it.each(["app/terms/page.tsx", "app/privacy/page.tsx", "app/refunds/page.tsx"])("%s uses the shared page and Illinois law", (file) => {
    const src = read(file);
    expect(src).toContain("LegalPage");
    expect(src).toContain("LEGAL_ENTITY");
    expect(src).toMatch(/State of Illinois/);
  });

  it("terms say fully online, Peoria County courts, and Ixis has no cash value", () => {
    const src = read("app/terms/page.tsx");
    expect(src).toContain("fully online business");
    expect(src).toContain("Peoria County, Illinois");
    expect(src).toContain("no cash value");
  });

  it("prices on the legal pages match the pricing constants", async () => {
    const pricing = await import("@/lib/ixis-pricing");
    const terms = read("app/terms/page.tsx");
    expect(terms).toContain(`$${pricing.ALL_ACCESS_MONTHLY_USD} a month`);
    expect(terms).toContain(`(${pricing.TRACK_UNLOCK_IXIS} Ixis)`);
  });

  it("refunds states cancellation, receipts, and non-refundable activation fees", () => {
    const src = read("app/refunds/page.tsx");
    expect(src).toContain("Refunds & cancellation");
    expect(src).toContain("by card or with Ixis");
    expect(src).toContain("end of the current paid period");
    expect(src).toContain("partial month");
    expect(src).toContain("one-time activation fee is non-refundable");
    expect(src).toContain("emailed receipt");
    expect(src).toContain('href="/billing"');
    expect(src).toContain("dispute a charge");
    expect(src).toContain("Peoria County, Illinois");
    expect(src).not.toContain("awad@apixis.dev");
  });

  it("privacy links to refunds and names the same courts", () => {
    const src = read("app/privacy/page.tsx");
    expect(src).toContain('href="/refunds"');
    expect(src).toContain('href="/billing"');
    expect(src).toContain("Peoria County, Illinois");
    expect(src).toContain("emailed to you as a receipt");
    expect(src).not.toContain("awad@apixis.dev");
  });

  it("the pricing FAQ uses the same cancel address as the legal pages", async () => {
    const pricing = await import("@/lib/ixis-pricing");
    const cancel = pricing.PLAN_FAQ.find((item) => item.q === "How do I cancel?");
    expect(cancel?.a).toContain("lyrixis@apixis.dev");
    expect(cancel?.a).not.toContain("awad@apixis.dev");
  });

  it("the footer links to the pages instead of mailto requests", () => {
    const footer = read("components/SiteFooter.tsx");
    for (const href of ['href="/terms"', 'href="/privacy"', 'href="/refunds"']) expect(footer).toContain(href);
    expect(footer).not.toContain("subject=Terms%20request");
  });
});

describe("shared-DB SQL", () => {
  const sql = read("supabase/shared-db/lyrixis_schema.sql")
    .split("\n")
    .filter((l) => !l.trim().startsWith("--"))
    .join("\n");

  it("stays inside lyrixis", () => {
    expect(sql).not.toMatch(/\bpublic\.[a-z_]/);
    expect(sql).not.toMatch(/schemaname = 'public'/);
  });

  it("adds no trigger on the shared auth.users table", () => {
    expect(sql).not.toMatch(/create trigger[^;]*on auth\.users/i);
  });

  it("has no unnamed 'create index if not exists'", () => {
    expect(sql).not.toMatch(/create (unique )?index if not exists on /i);
  });
});
