import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CIXY_SYSTEM_PROMPT, CIXY_SYSTEM_PROMPT_FREE } from "@/lib/cixy-prompt";
import {
  CIXY_LLM_BENCH_MS,
  CIXY_LLM_DEFAULT_MODELS,
  CIXY_LLM_ENV_KEYS,
  CIXY_LLM_ORDER,
  CIXY_LLM_ROUTE_MAX_SECONDS,
  CIXY_LLM_TIMEOUT_MS,
  CixyLlmError,
  cixyComplete,
  cixyTranscriptIsSensitive,
  parseCixyJson,
  resetCixyLlmBench,
  type CixyLlmProvider,
} from "./cixy-llm";

const USER_TEXT = "USER_MESSAGE_SHOULD_NOT_BE_LOGGED";
const SECRET_KEY = "test-provider-key";

function clearLlmEnv(): void {
  for (const key of CIXY_LLM_ENV_KEYS) delete process.env[key];
  resetCixyLlmBench();
}

function enable(ids: readonly CixyLlmProvider[]): void {
  if (ids.includes("gemini")) process.env.GEMINI_API_KEY = SECRET_KEY;
  if (ids.includes("groq")) process.env.GROQ_API_KEY = SECRET_KEY;
  if (ids.includes("openrouter")) process.env.OPENROUTER_API_KEY = SECRET_KEY;
  if (ids.includes("cloudflare")) {
    process.env.CLOUDFLARE_AI_ACCOUNT_ID = "a".repeat(32);
    process.env.CLOUDFLARE_AI_API_TOKEN = SECRET_KEY;
  }
  if (ids.includes("anthropic")) process.env.ANTHROPIC_API_KEY = SECRET_KEY;
}

function providerOf(url: string): CixyLlmProvider | "unknown" {
  if (url.includes("generativelanguage.googleapis.com")) return "gemini";
  if (url.includes("api.groq.com")) return "groq";
  if (url.includes("openrouter.ai")) return "openrouter";
  if (url.includes("api.cloudflare.com")) return "cloudflare";
  if (url.includes("api.anthropic.com")) return "anthropic";
  return "unknown";
}

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function okFor(id: CixyLlmProvider, text: string): Response {
  if (id === "gemini") {
    return jsonResponse(200, {
      candidates: [{ content: { parts: [{ thought: true, text: "hidden" }, { text }] } }],
    });
  }
  if (id === "anthropic") {
    return jsonResponse(200, { content: [{ type: "text", text }] });
  }
  if (id === "cloudflare") {
    return jsonResponse(200, { success: true, result: { response: text } });
  }
  return jsonResponse(200, { choices: [{ message: { content: text } }] });
}

type Step = { status: number; body?: unknown } | { text: string } | "throw" | "timeout";

function scriptedFetch(steps: Partial<Record<CixyLlmProvider, Step[]>>): { urls: string[]; inits: RequestInit[] } {
  const urls: string[] = [];
  const inits: RequestInit[] = [];
  const cursor = new Map<string, number>();
  vi.stubGlobal(
    "fetch",
    (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      urls.push(url);
      inits.push(init ?? {});
      const id = providerOf(url);
      if (id === "unknown") throw new Error("unexpected url");
      const list = steps[id] ?? [];
      const index = cursor.get(id) ?? 0;
      cursor.set(id, index + 1);
      const step = list[index] ?? list[list.length - 1];
      if (!step) throw new Error(`unscripted ${id}`);
      if (step === "throw") throw new TypeError("network down");
      if (step === "timeout") {
        const error = new Error("timed out");
        error.name = "TimeoutError";
        throw error;
      }
      if ("text" in step) return okFor(id, step.text);
      return jsonResponse(step.status, step.body ?? { error: "no" });
    }) as typeof fetch,
  );
  return { urls, inits };
}

const ask = {
  system: "You are Cixy.",
  systemFree: "FREE_PROMPT",
  messages: [{ role: "user" as const, content: USER_TEXT }],
  maxTokens: 256,
};

const logs: string[] = [];
const savedEnv: Record<string, string | undefined> = {};

beforeEach(() => {
  for (const key of CIXY_LLM_ENV_KEYS) savedEnv[key] = process.env[key];
  clearLlmEnv();
  logs.length = 0;
  vi.spyOn(console, "info").mockImplementation((...args: unknown[]) => {
    logs.push(args.map(String).join(" "));
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  for (const key of CIXY_LLM_ENV_KEYS) {
    if (savedEnv[key] === undefined) delete process.env[key];
    else process.env[key] = savedEnv[key];
  }
});

describe("cixy text provider chain", () => {
  it("tries Cloudflare first, then Gemini, and stops at the first success", async () => {
    expect(CIXY_LLM_ORDER).toEqual(["cloudflare", "gemini", "openrouter", "groq", "anthropic"]);
    expect(CIXY_LLM_TIMEOUT_MS.cloudflare).toBe(15_000);
    expect(CIXY_LLM_TIMEOUT_MS.gemini).toBe(15_000);
    expect(CIXY_LLM_DEFAULT_MODELS.gemini).toBe("gemini-2.5-flash-lite");
    expect(CIXY_LLM_DEFAULT_MODELS.anthropic).toBe("claude-haiku-4-5-20251001");
    expect(CIXY_LLM_BENCH_MS).toBe(60_000);
    const budget = CIXY_LLM_ORDER.reduce((sum, id) => sum + CIXY_LLM_TIMEOUT_MS[id], 0);
    expect(budget).toBeLessThanOrEqual(CIXY_LLM_ROUTE_MAX_SECONDS * 1000);
    enable(CIXY_LLM_ORDER);
    const seen = scriptedFetch({
      cloudflare: [{ text: "```\nfrom cloudflare\n```" }],
      gemini: [{ text: "from gemini" }],
      openrouter: [{ text: "from openrouter" }],
      groq: [{ text: "from groq" }],
      anthropic: [{ text: "from anthropic" }],
    });

    const result = await cixyComplete(ask);
    expect(result).toEqual({
      text: "from cloudflare",
      provider: "cloudflare",
      model: CIXY_LLM_DEFAULT_MODELS.cloudflare,
    });
    expect(seen.urls.map(providerOf)).toEqual(["cloudflare"]);
    expect(seen.urls[0]?.includes(SECRET_KEY)).toBe(false);
    const headers = new Headers(seen.inits[0]?.headers);
    expect(headers.get("authorization")).toBe(`Bearer ${SECRET_KEY}`);
    expect(seen.inits[0]?.signal).toBeInstanceOf(AbortSignal);
    const body = JSON.parse(String(seen.inits[0]?.body)) as {
      max_tokens: number;
      messages: Array<{ content: string }>;
    };
    expect(body.messages[0]?.content).toBe("FREE_PROMPT");
    expect(body.max_tokens).toBe(256);
  });

  it("skips providers whose env vars are missing, including Groq", async () => {
    process.env.GEMINI_API_KEY = "   ";
    process.env.GROQ_API_KEY = "";
    enable(["openrouter", "anthropic"]);
    const seen = scriptedFetch({
      openrouter: [{ status: 500 }],
      anthropic: [{ text: "from anthropic" }],
    });

    const result = await cixyComplete(ask);
    expect(result.provider).toBe("anthropic");
    expect(result.model).toBe(CIXY_LLM_DEFAULT_MODELS.anthropic);
    expect(result.text).toBe("from anthropic");
    expect(seen.urls.map(providerOf)).toEqual(["openrouter", "anthropic"]);
    const anthropicBody = JSON.parse(String(seen.inits[1]?.body)) as { system: string };
    expect(anthropicBody.system).toBe("You are Cixy.");
  });

  it("falls through a low credit balance and a 429, and benches both for 60 seconds", async () => {
    enable(["cloudflare", "gemini", "openrouter"]);
    let now = 1_000_000;
    vi.spyOn(Date, "now").mockImplementation(() => now);
    const seen = scriptedFetch({
      cloudflare: [{ status: 429, body: { error: "rate limit" } }, { text: "from cloudflare" }],
      gemini: [{ status: 400, body: { error: { message: "Your credit balance is too low to access the Anthropic API." } } }],
      openrouter: [{ text: "from openrouter" }],
    });

    const first = await cixyComplete(ask);
    expect(first.provider).toBe("openrouter");
    expect(first.model).toBe(CIXY_LLM_DEFAULT_MODELS.openrouter);
    expect(seen.urls.map(providerOf)).toEqual(["cloudflare", "gemini", "openrouter"]);

    seen.urls.length = 0;
    now = 1_000_000 + 30_000;
    const second = await cixyComplete(ask);
    expect(second.provider).toBe("openrouter");
    expect(seen.urls.map(providerOf)).toEqual(["openrouter"]);

    seen.urls.length = 0;
    now = 1_000_000 + CIXY_LLM_BENCH_MS + 1;
    const third = await cixyComplete(ask);
    expect(third.provider).toBe("cloudflare");
    expect(seen.urls.map(providerOf)[0]).toBe("cloudflare");
  });

  it("does not bench a timeout, and still tries when every provider is benched", async () => {
    enable(["cloudflare", "gemini"]);
    let now = 5_000;
    vi.spyOn(Date, "now").mockImplementation(() => now);
    const seen = scriptedFetch({
      cloudflare: ["timeout", { text: "from cloudflare" }],
      gemini: [{ text: "from gemini" }],
    });

    const first = await cixyComplete(ask);
    expect(first.provider).toBe("gemini");
    expect(first.text).toBe("from gemini");
    expect(seen.urls.map(providerOf)).toEqual(["cloudflare", "gemini"]);

    seen.urls.length = 0;
    now = 5_000 + 1_000;
    const during = await cixyComplete(ask);
    expect(during.provider).toBe("cloudflare");
    expect(seen.urls.map(providerOf)).toEqual(["cloudflare"]);

    clearLlmEnv();
    vi.spyOn(console, "info").mockImplementation((...args: unknown[]) => {
      logs.push(args.map(String).join(" "));
    });
    enable(["cloudflare", "gemini", "anthropic"]);
    now = 9_000;
    vi.spyOn(Date, "now").mockImplementation(() => now);
    const blocked = scriptedFetch({
      cloudflare: [
        { status: 429, body: { error: "rate limit" } },
        { text: "from cloudflare" },
      ],
      gemini: [{ status: 429, body: { error: "too many requests" } }],
      anthropic: [{ status: 400, body: { error: { message: "Your credit balance is too low" } } }],
    });
    await expect(cixyComplete(ask)).rejects.toBeInstanceOf(CixyLlmError);
    blocked.urls.length = 0;
    now = 9_000 + 1_000;
    const forced = await cixyComplete(ask);
    expect(forced.provider).toBe("cloudflare");
    expect(blocked.urls.map(providerOf)[0]).toBe("cloudflare");

    clearLlmEnv();
    vi.spyOn(console, "info").mockImplementation((...args: unknown[]) => {
      logs.push(args.map(String).join(" "));
    });
    enable(["openrouter", "groq"]);
    const server = scriptedFetch({
      openrouter: [{ status: 500 }, { text: "from openrouter" }],
      groq: [{ text: "from groq" }],
    });
    const failed = await cixyComplete(ask);
    expect(failed.provider).toBe("groq");
    server.urls.length = 0;
    const retried = await cixyComplete(ask);
    expect(retried.provider).toBe("openrouter");
    expect(server.urls.map(providerOf)[0]).toBe("openrouter");
  });

  it("sends wallet, bank, and trading details only to Anthropic", async () => {
    enable(["gemini", "cloudflare", "openrouter", "anthropic"]);
    const seen = scriptedFetch({
      gemini: [{ text: "should not be used" }],
      anthropic: [{ text: "from anthropic" }],
    });
    const messages = [{ role: "user" as const, content: "My wallet balance is 400 Ixis." }];
    expect(cixyTranscriptIsSensitive(messages)).toBe(true);
    expect(cixyTranscriptIsSensitive([{ content: "My trading account number is 123456789." }])).toBe(true);
    expect(cixyTranscriptIsSensitive([{ content: "What does All-Access cost?" }])).toBe(false);
    expect(cixyTranscriptIsSensitive([{ content: "The loudness balance is -1 dBTP." }])).toBe(false);

    const result = await cixyComplete({
      ...ask,
      messages,
      sensitive: true,
      anthropicModel: "claude-haiku-4-5-20251001",
    });
    expect(result.provider).toBe("anthropic");
    expect(result.model).toBe("claude-haiku-4-5-20251001");
    expect(seen.urls.map(providerOf)).toEqual(["anthropic"]);
    const body = JSON.parse(String(seen.inits[0]?.body)) as { model: string; system: string };
    expect(body.model).toBe("claude-haiku-4-5-20251001");
    expect(body.system).toBe("You are Cixy.");
  });

  it("does not fall through to a free provider when a sensitive Anthropic call fails", async () => {
    enable(["gemini", "anthropic"]);
    const seen = scriptedFetch({
      gemini: [{ text: "from gemini" }],
      anthropic: [{ status: 400, body: { error: { message: "Your credit balance is too low" } } }],
    });
    await expect(cixyComplete({ ...ask, sensitive: true })).rejects.toMatchObject({
      billing: true,
      message: expect.stringMatching(/credit balance/),
    });
    expect(seen.urls.map(providerOf)).toEqual(["anthropic"]);
  });

  it("logs the provider and omits keys and message text", async () => {
    enable(["cloudflare", "gemini"]);
    scriptedFetch({
      cloudflare: [{ status: 429, body: { error: USER_TEXT } }],
      gemini: [{ text: "from gemini" }],
    });
    await cixyComplete(ask);
    const joined = logs.join("\n");
    expect(joined).toMatch(/cixy_llm_answered/);
    expect(joined).toMatch(/"provider":"gemini"/);
    expect(joined).toMatch(/"provider":"cloudflare"/);
    expect(joined.includes(SECRET_KEY)).toBe(false);
    expect(joined.includes(USER_TEXT)).toBe(false);
    expect(joined.includes("x-goog-api-key")).toBe(false);
  });

  it("strips code fences and validates JSON objects", () => {
    const parsed = parseCixyJson('```json\n{"clips":[]}\n```') as { clips: unknown[] };
    expect(parsed.clips).toEqual([]);
    expect(() => parseCixyJson("not json")).toThrow(CixyLlmError);
    expect(() => parseCixyJson("```json\n\"plain\"\n```")).toThrow(CixyLlmError);
  });

  it("gives the chat route enough time for the whole chain", () => {
    const root = path.resolve(__dirname, "../..");
    const chat = readFileSync(path.join(root, "app/api/cixy/route.ts"), "utf8");
    const lyrics = readFileSync(path.join(root, "app/api/voice-songs/lyrics/route.ts"), "utf8");
    expect(chat).toMatch(/export const maxDuration = 60/);
    expect(lyrics).toMatch(/export const maxDuration = 60/);
    expect(CIXY_SYSTEM_PROMPT.length).toBeGreaterThan(CIXY_SYSTEM_PROMPT_FREE.length);
  });
});
