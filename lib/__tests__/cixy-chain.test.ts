import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/services/catalog", () => ({
  sanitizeCatalogQuery: (raw: string | null | undefined) => String(raw ?? "").trim().slice(0, 80),
  searchCatalog: vi.fn(async () => [
    {
      publicId: "rec_1",
      title: "Window",
      artist: "Amina",
      year: 2024,
      isrc: "US-S1Z-24-00001",
      iswc: null,
      upc: null,
      writers: ["Amina Cole"],
      source: "original",
    },
  ]),
}));

import { searchCatalog } from "@/services/catalog";
import { askCixy, transcriptNeedsCatalogTool } from "@/services/cixy";

const SECRET = "test-provider-key";
const TOUCHED = [
  "ANTHROPIC_API_KEY",
  "GEMINI_API_KEY",
  "GROQ_API_KEY",
  "OPENROUTER_API_KEY",
  "CLOUDFLARE_AI_ACCOUNT_ID",
  "CLOUDFLARE_AI_API_TOKEN",
  "AI_MODEL",
  "ANTHROPIC_MODEL",
] as const;
const savedEnv: Record<string, string | undefined> = {};

function providerOf(url: string): string {
  if (url.includes("api.cloudflare.com")) return "cloudflare";
  if (url.includes("api.anthropic.com")) return "anthropic";
  if (url.includes("generativelanguage.googleapis.com")) return "gemini";
  return "other";
}

beforeEach(() => {
  for (const key of TOUCHED) {
    savedEnv[key] = process.env[key];
    delete process.env[key];
  }
  vi.mocked(searchCatalog).mockClear();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  for (const key of TOUCHED) {
    if (savedEnv[key] === undefined) delete process.env[key];
    else process.env[key] = savedEnv[key];
  }
});

describe("Cixy chat routing", () => {
  it("sends a normal question to the free chain and keeps the persona off the tool path", async () => {
    expect(transcriptNeedsCatalogTool([{ role: "user", content: "What LUFS should I master for Spotify?" }])).toBe(false);
    expect(transcriptNeedsCatalogTool([{ role: "user", content: "Which tracks are in the catalog?" }])).toBe(true);
    process.env.CLOUDFLARE_AI_ACCOUNT_ID = "a".repeat(32);
    process.env.CLOUDFLARE_AI_API_TOKEN = SECRET;
    process.env.ANTHROPIC_API_KEY = SECRET;
    const urls: string[] = [];
    vi.stubGlobal(
      "fetch",
      (async (input: RequestInfo | URL, init?: RequestInit) => {
        urls.push(String(input));
        const body = JSON.parse(String(init?.body)) as { tools?: unknown; messages?: Array<{ content: string }> };
        expect(body.tools).toBeUndefined();
        expect(body.messages?.[0]?.content).toMatch(/Lyrixis's native AI/);
        expect(body.messages?.[0]?.content).not.toMatch(/gain staging/);
        return new Response(JSON.stringify({ success: true, result: { response: "Aim for -14 LUFS." } }), { status: 200 });
      }) as typeof fetch,
    );

    const result = await askCixy([{ role: "user", content: "What LUFS should I master for Spotify?" }]);
    expect(result.provider).toBe("cloudflare");
    expect(result.reply).toBe("Aim for -14 LUFS.");
    expect(result.usedCatalog).toBe(false);
    expect(urls.map(providerOf)).toEqual(["cloudflare"]);
    expect(searchCatalog).not.toHaveBeenCalled();
  });

  it("keeps catalog tool calling on Anthropic, then falls through on a billing error", async () => {
    process.env.ANTHROPIC_API_KEY = SECRET;
    process.env.GEMINI_API_KEY = SECRET;
    const urls: string[] = [];
    const bodies: Array<Record<string, unknown>> = [];
    vi.stubGlobal(
      "fetch",
      (async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        urls.push(url);
        const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
        bodies.push(body);
        if (url.includes("api.anthropic.com")) {
          return new Response(JSON.stringify({ error: { message: "Your credit balance is too low" } }), { status: 400 });
        }
        return new Response(
          JSON.stringify({ candidates: [{ content: { parts: [{ text: "Window by Amina is in the catalog." }] } }] }),
          { status: 200 },
        );
      }) as typeof fetch,
    );

    const result = await askCixy([{ role: "user", content: "Which tracks are in the catalog right now?" }]);
    expect(urls.map(providerOf)).toEqual(["anthropic", "gemini"]);
    expect(bodies[0]?.tools).toEqual([expect.objectContaining({ name: "search_catalog" })]);
    expect(bodies[0]?.system).toMatch(/gain staging/);
    const gemini = JSON.stringify(bodies[1]);
    expect(gemini).toContain("Amina Cole");
    expect(gemini).toContain("Public catalog");
    expect(gemini).not.toContain(SECRET);
    expect(result.provider).toBe("gemini");
    expect(result.usedCatalog).toBe(true);
    expect(result.reply).toMatch(/Window/);
  });

  it("does not send a wallet balance to a free provider", async () => {
    process.env.ANTHROPIC_API_KEY = SECRET;
    process.env.GEMINI_API_KEY = SECRET;
    const urls: string[] = [];
    vi.stubGlobal(
      "fetch",
      (async (input: RequestInfo | URL) => {
        urls.push(String(input));
        return new Response(JSON.stringify({ error: { message: "Your credit balance is too low" } }), { status: 400 });
      }) as typeof fetch,
    );

    await expect(
      askCixy([{ role: "user", content: "My wallet balance is 400 Ixis. What can I unlock?" }]),
    ).rejects.toMatchObject({ code: "cixy_upstream" });
    expect(urls.map(providerOf)).toEqual(["anthropic"]);
    expect(searchCatalog).not.toHaveBeenCalled();
  });
});
