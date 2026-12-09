/**
 * Cixy text completion. Free providers first, Anthropic last.
 *
 * Plain fetch, no SDK. The catalog tool loop in services/cixy.ts stays on
 * Anthropic. This module only returns text.
 *
 * Order (a provider whose env vars are missing is skipped):
 *   1. Cloudflare AI   CLOUDFLARE_AI_ACCOUNT_ID
 *                      + CLOUDFLARE_AI_API_TOKEN     15s
 *   2. Gemini          GEMINI_API_KEY               15s
 *   3. OpenRouter      OPENROUTER_API_KEY            6s
 *   4. Groq            GROQ_API_KEY                  6s
 *   5. Anthropic       ANTHROPIC_API_KEY            12s
 *
 * A 429 or a billing error benches that provider for 60 seconds. A timeout
 * does not. If every configured provider is benched, the call tries them
 * anyway so one slow round cannot blank chat for a minute. Auth errors,
 * 5xx, network errors, and empty replies fail over without a bench.
 * `sensitive: true` skips the free providers and calls Anthropic only.
 * Free providers use `systemFree` when it is set. Anthropic always uses
 * `system`.
 */

export const CIXY_LLM_ORDER = [
  "cloudflare",
  "gemini",
  "openrouter",
  "groq",
  "anthropic",
] as const;

export type CixyLlmProvider = (typeof CIXY_LLM_ORDER)[number];

export const CIXY_LLM_DEFAULT_MODELS: Record<CixyLlmProvider, string> = {
  gemini: "gemini-2.5-flash-lite",
  cloudflare: "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
  openrouter: "google/gemma-4-31b-it:free",
  groq: "llama-3.3-70b-versatile",
  anthropic: "claude-haiku-4-5-20251001",
};

/** Per-provider HTTP timeout. The sum stays under the 60s chat route limit. */
export const CIXY_LLM_TIMEOUT_MS: Record<CixyLlmProvider, number> = {
  cloudflare: 15_000,
  gemini: 15_000,
  openrouter: 6_000,
  groq: 6_000,
  anthropic: 12_000,
};

/** Chat and lyric routes must be at least this many seconds. */
export const CIXY_LLM_ROUTE_MAX_SECONDS = 60;

/** Env vars this module reads. Model overrides are optional. */
export const CIXY_LLM_ENV_KEYS = [
  "GEMINI_API_KEY",
  "GEMINI_MODEL",
  "CLOUDFLARE_AI_ACCOUNT_ID",
  "CLOUDFLARE_AI_API_TOKEN",
  "CLOUDFLARE_AI_MODEL",
  "OPENROUTER_API_KEY",
  "OPENROUTER_MODEL",
  "GROQ_API_KEY",
  "GROQ_MODEL",
  "ANTHROPIC_API_KEY",
  "ANTHROPIC_MODEL",
  "AI_MODEL",
  "AI_PROVIDER",
] as const;

/** How long a rate-limited or billed-out provider stays benched. Timeouts do not bench. */
export const CIXY_LLM_BENCH_MS = 60_000;

const DEFAULT_MAX_TOKENS = 1024;
const MAX_TOKENS_CAP = 4096;

export type CixyLlmMessage = {
  role: "user" | "assistant";
  content: string;
};

export type CixyCompleteInput = {
  system?: string;
  messages: ReadonlyArray<CixyLlmMessage>;
  maxTokens?: number;
  temperature?: number;
  /**
   * Shorter system prompt for the free providers. Anthropic still receives
   * `system`. Omit this and every provider sees `system`.
   */
  systemFree?: string;
  /** Wallet, payment, bank, trading, or account data. Anthropic only. */
  sensitive?: boolean;
  /**
   * Anthropic model for this call. Wins over ANTHROPIC_MODEL.
   * Lyrixis chat passes resolveModel() (haiku unless a claude override is set).
   */
  anthropicModel?: string;
  /**
   * Skip these providers unless that would leave nobody to call.
   * The catalog tool loop uses this after Anthropic already failed, so the
   * text fallback does not spend the Anthropic timeout twice.
   */
  avoid?: readonly CixyLlmProvider[];
};

export type CixyCompleteResult = {
  text: string;
  provider: CixyLlmProvider;
  model: string;
};

export class CixyLlmError extends Error {
  readonly status: number | null;
  readonly billing: boolean;

  constructor(
    message = "Cixy could not answer.",
    status: number | null = null,
    billing = false,
  ) {
    super(message);
    this.name = "CixyLlmError";
    this.status = status;
    this.billing = billing;
  }
}

type FailKind =
  | "rate_limit"
  | "quota"
  | "auth"
  | "server"
  | "timeout"
  | "network"
  | "empty"
  | "other";

class ProviderFailure extends Error {
  readonly kind: FailKind;
  readonly status: number;

  constructor(kind: FailKind, status: number) {
    super(kind);
    this.name = "ProviderFailure";
    this.kind = kind;
    this.status = status;
  }
}

type ChatTurn = { role: "user" | "assistant"; content: string };

type Prepared = {
  system?: string;
  systemFree?: string;
  messages: ChatTurn[];
  maxTokens: number;
  temperature?: number;
};

type ReadyProvider = {
  id: CixyLlmProvider;
  model: string;
  complete: (input: Prepared) => Promise<string>;
};

const benchedUntil = new Map<CixyLlmProvider, number>();

/** Test hook. Production calls do not need this. */
export function resetCixyLlmBench(): void {
  benchedUntil.clear();
}

export function cixyLlmReady(env: Record<string, string | undefined>): boolean {
  return configuredIds(env).length > 0;
}

/**
 * True when at least one provider has the env vars it needs.
 * Does not reveal which, and never returns a key.
 */
export function cixyLlmConfigured(): boolean {
  return cixyLlmReady(process.env);
}

/** True when a provider other than Anthropic can take a text call. */
export function cixyLlmFreeConfigured(): boolean {
  return configuredIds(process.env).some((id) => id !== "anthropic");
}

/**
 * Anthropic model id. A claude id in ANTHROPIC_MODEL or AI_MODEL wins.
 * Empty values fall through to Lyrixis haiku.
 */
export function resolveCixyAnthropicModel(): string {
  const provider = (readEnv("AI_PROVIDER") ?? "anthropic").toLowerCase();
  const configured = readEnv("AI_MODEL") ?? readEnv("ANTHROPIC_MODEL");
  if (provider === "anthropic" && configured && configured.startsWith("claude")) return configured;
  return CIXY_LLM_DEFAULT_MODELS.anthropic;
}

const PRIVATE_CARD = /(?:^|\D)(?:\d[ -]?){13,19}(?!\d)/;
const PRIVATE_IBAN = /\b[A-Z]{2}\d{2}[A-Z0-9]{11,30}\b/;
const PRIVATE_ACCOUNT =
  /\b(?:bank\s+account|account\s+number|card\s+number|routing\s+number|trading\s+account|brokerage\s+account)\b[^.\n]{0,40}\d{4,}/i;
const PRIVATE_OWN_ACCOUNT =
  /\b(?:my|our)\s+(?:bank|trading|brokerage)\s+account\b/i;
const PRIVATE_BALANCE =
  /\b(?:wallet|ixis|trading|brokerage|portfolio)\s+balance\s*(?:is|of|:)\s*[$€£]?\s*\d|\b(?:my|our)\s+balance\s*(?:is|of|:)\s*[$€£]?\s*\d|\bbalance\s*(?:is|of|:)\s*[$€£]\s*\d|\bbalance\s*(?:is|of|:)\s*\d[\d,]*\s*ixis\b/i;
const PRIVATE_SECRET =
  /\b(?:apx_(?:live|test)_[A-Za-z0-9]{8,}|sk-(?:ant|live|test)-[A-Za-z0-9]{8,})/;

/**
 * True when the chat itself includes wallet, payment, bank, trading, or account data.
 * Plan prices in the static Cixy prompt are not private.
 */
export function cixyTranscriptIsSensitive(
  messages: ReadonlyArray<{ content: string }>,
): boolean {
  return messages.some((message) => {
    const text = message.content;
    return (
      PRIVATE_CARD.test(text) ||
      PRIVATE_IBAN.test(text) ||
      PRIVATE_ACCOUNT.test(text) ||
      PRIVATE_OWN_ACCOUNT.test(text) ||
      PRIVATE_BALANCE.test(text) ||
      PRIVATE_SECRET.test(text)
    );
  });
}

export function stripCodeFences(text: string): string {
  const trimmed = text.trim();
  const fenced = trimmed.match(/^```[A-Za-z0-9_-]*\s*([\s\S]*?)\s*```$/);
  return (fenced?.[1] ?? trimmed).trim();
}

/** Strip a code fence, then require a JSON object or array. */
export function parseCixyJson(text: string): unknown {
  const raw = stripCodeFences(text);
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (parsed === null || typeof parsed !== "object") {
      throw new Error("not an object");
    }
    return parsed;
  } catch (error) {
    if (error instanceof CixyLlmError) throw error;
    throw new CixyLlmError("Cixy returned invalid JSON.");
  }
}

export async function cixyComplete(
  input: CixyCompleteInput,
): Promise<CixyCompleteResult> {
  const prepared = prepare(input);
  const sensitive = input.sensitive === true;
  const providers = readyProviders(sensitive, input.anthropicModel);
  if (providers.length === 0) {
    throw new CixyLlmError();
  }

  const avoid = new Set(input.avoid ?? []);
  const allowed = providers.filter((provider) => !avoid.has(provider.id));
  const pool = allowed.length > 0 ? allowed : providers;
  const now = Date.now();
  const unbenched = pool.filter((provider) => sensitive || !isBenched(provider.id, now));
  const lineup = unbenched.length > 0 ? unbenched : pool;
  let lastStatus: number | null = null;
  let billing = false;

  for (const provider of lineup) {
    try {
      const text = await provider.complete(prepared);
      logEvent({
        msg: "cixy_llm_answered",
        provider: provider.id,
        model: provider.model,
        sensitive,
      });
      return { text, provider: provider.id, model: provider.model };
    } catch (error) {
      const failure = asFailure(error);
      lastStatus = failure.status > 0 ? failure.status : lastStatus;
      if (failure.kind === "quota") billing = true;
      if (failure.kind === "rate_limit" || failure.kind === "quota") {
        benchedUntil.set(provider.id, Date.now() + CIXY_LLM_BENCH_MS);
      }
      logEvent({
        msg: "cixy_llm_failover",
        provider: provider.id,
        status: failure.status,
        kind: failure.kind,
        sensitive,
      });
    }
  }

  throw new CixyLlmError(
    billing ? "Your credit balance is too low." : "Cixy could not answer.",
    lastStatus,
    billing,
  );
}

function prepare(input: CixyCompleteInput): Prepared {
  const messages: ChatTurn[] = [];
  for (const message of input.messages ?? []) {
    if (message.role !== "user" && message.role !== "assistant") continue;
    const content = typeof message.content === "string" ? message.content.trim() : "";
    if (!content) continue;
    messages.push({ role: message.role, content });
  }

  const last = messages[messages.length - 1];
  if (!last || last.role !== "user") {
    throw new CixyLlmError();
  }

  const system = input.system?.trim();
  const systemFree = input.systemFree?.trim();
  const temperature = clampTemperature(input.temperature);
  return {
    ...(system ? { system } : {}),
    ...(systemFree ? { systemFree } : {}),
    messages,
    maxTokens: clampMaxTokens(input.maxTokens),
    ...(temperature === undefined ? {} : { temperature }),
  };
}

function providerView(input: Prepared, free: boolean): Prepared {
  if (!free) return input;
  const system = input.systemFree?.trim() || input.system;
  return { ...input, ...(system ? { system } : {}) };
}

function clampMaxTokens(value: number | undefined): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return DEFAULT_MAX_TOKENS;
  }
  return Math.min(MAX_TOKENS_CAP, Math.max(1, Math.floor(value)));
}

function clampTemperature(value: number | undefined): number | undefined {
  if (typeof value !== "number" || !Number.isFinite(value)) return undefined;
  if (value < 0 || value > 2) return undefined;
  return value;
}

function configuredIds(env: Record<string, string | undefined>): CixyLlmProvider[] {
  const has = (name: string) => Boolean(env[name]?.trim());
  const ids: CixyLlmProvider[] = [];
  const account = env.CLOUDFLARE_AI_ACCOUNT_ID?.trim() ?? "";
  if (has("CLOUDFLARE_AI_API_TOKEN") && /^[A-Za-z0-9]{16,64}$/.test(account)) ids.push("cloudflare");
  if (has("GEMINI_API_KEY")) ids.push("gemini");
  if (has("OPENROUTER_API_KEY")) ids.push("openrouter");
  if (has("GROQ_API_KEY")) ids.push("groq");
  if (has("ANTHROPIC_API_KEY")) ids.push("anthropic");
  return ids;
}

function readyProviders(sensitive: boolean, anthropicModel?: string): ReadyProvider[] {
  const providers = [
    readyCloudflare(),
    readyGemini(),
    readyOpenRouter(),
    readyGroq(),
    readyAnthropic(anthropicModel),
  ].filter((provider): provider is ReadyProvider => provider !== null);

  if (!sensitive) return providers;
  return providers.filter((provider) => provider.id === "anthropic");
}

function readyGemini(): ReadyProvider | null {
  const apiKey = readEnv("GEMINI_API_KEY");
  if (!apiKey) return null;
  const model = modelId(
    readEnv("GEMINI_MODEL"),
    CIXY_LLM_DEFAULT_MODELS.gemini,
    /^[A-Za-z0-9._-]{1,80}$/,
  );
  return {
    id: "gemini",
    model,
    complete: async (input) => {
      const view = providerView(input, true);
      const { json } = await postJson(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        { "x-goog-api-key": apiKey },
        {
          ...(view.system
            ? { system_instruction: { parts: [{ text: view.system }] } }
            : {}),
          contents: geminiContents(view.messages),
          generationConfig: {
            maxOutputTokens: view.maxTokens,
            ...(view.temperature === undefined ? {} : { temperature: view.temperature }),
          },
        },
        CIXY_LLM_TIMEOUT_MS.gemini,
      );
      return requireText(geminiText(json));
    },
  };
}

function readyCloudflare(): ReadyProvider | null {
  const accountId = readEnv("CLOUDFLARE_AI_ACCOUNT_ID");
  const apiToken = readEnv("CLOUDFLARE_AI_API_TOKEN");
  if (!accountId || !apiToken) return null;
  if (!/^[A-Za-z0-9]{16,64}$/.test(accountId)) return null;
  const model = modelId(
    readEnv("CLOUDFLARE_AI_MODEL"),
    CIXY_LLM_DEFAULT_MODELS.cloudflare,
    /^@[A-Za-z0-9._/-]{1,120}$/,
  );
  return {
    id: "cloudflare",
    model,
    complete: async (input) => {
      const view = providerView(input, true);
      const { json, sample } = await postJson(
        `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${model}`,
        { authorization: `Bearer ${apiToken}` },
        {
          messages: openAiMessages(view.system, view.messages),
          max_tokens: view.maxTokens,
          ...(view.temperature === undefined ? {} : { temperature: view.temperature }),
        },
        CIXY_LLM_TIMEOUT_MS.cloudflare,
      );
      if (isRecord(json) && json.success === false) {
        throw new ProviderFailure(kindFrom(200, sample), 200);
      }
      return requireText(cloudflareText(json));
    },
  };
}

function readyOpenRouter(): ReadyProvider | null {
  const apiKey = readEnv("OPENROUTER_API_KEY");
  if (!apiKey) return null;
  const model = modelId(
    readEnv("OPENROUTER_MODEL"),
    CIXY_LLM_DEFAULT_MODELS.openrouter,
    /^[A-Za-z0-9._:@/-]{1,120}$/,
  );
  return {
    id: "openrouter",
    model,
    complete: (input) =>
      openAiComplete(
        "https://openrouter.ai/api/v1/chat/completions",
        {
          authorization: `Bearer ${apiKey}`,
          "http-referer": "https://lyrixis.apixis.dev",
          "x-title": "Cixy",
        },
        model,
        providerView(input, true),
        CIXY_LLM_TIMEOUT_MS.openrouter,
      ),
  };
}

function readyGroq(): ReadyProvider | null {
  const apiKey = readEnv("GROQ_API_KEY");
  if (!apiKey) return null;
  const model = modelId(
    readEnv("GROQ_MODEL"),
    CIXY_LLM_DEFAULT_MODELS.groq,
    /^[A-Za-z0-9._-]{1,80}$/,
  );
  return {
    id: "groq",
    model,
    complete: (input) =>
      openAiComplete(
        "https://api.groq.com/openai/v1/chat/completions",
        { authorization: `Bearer ${apiKey}` },
        model,
        providerView(input, true),
        CIXY_LLM_TIMEOUT_MS.groq,
      ),
  };
}

function readyAnthropic(override?: string): ReadyProvider | null {
  const apiKey = readEnv("ANTHROPIC_API_KEY");
  if (!apiKey) return null;
  const model = modelId(
    override?.trim() || resolveCixyAnthropicModel(),
    CIXY_LLM_DEFAULT_MODELS.anthropic,
    /^[A-Za-z0-9._-]{1,80}$/,
  );
  return {
    id: "anthropic",
    model,
    complete: async (input) => {
      const { json } = await postJson(
        "https://api.anthropic.com/v1/messages",
        {
          "x-api-key": apiKey,
          "anthropic-version": "2023-06-01",
        },
        {
          model,
          max_tokens: input.maxTokens,
          ...(input.temperature === undefined ? {} : { temperature: input.temperature }),
          ...(input.system ? { system: input.system } : {}),
          messages: input.messages.map((message) => ({
            role: message.role,
            content: message.content,
          })),
        },
        CIXY_LLM_TIMEOUT_MS.anthropic,
      );
      return requireText(anthropicText(json));
    },
  };
}

async function openAiComplete(
  url: string,
  headers: Record<string, string>,
  model: string,
  input: Prepared,
  timeoutMs: number,
): Promise<string> {
  const { json } = await postJson(
    url,
    headers,
    {
      model,
      max_tokens: input.maxTokens,
      ...(input.temperature === undefined ? {} : { temperature: input.temperature }),
      messages: openAiMessages(input.system, input.messages),
    },
    timeoutMs,
  );
  return requireText(openAiText(json));
}

function openAiMessages(
  system: string | undefined,
  messages: readonly ChatTurn[],
): Array<{ role: string; content: string }> {
  const out: Array<{ role: string; content: string }> = [];
  if (system) out.push({ role: "system", content: system });
  for (const message of messages) {
    out.push({ role: message.role, content: message.content });
  }
  return out;
}

function geminiContents(
  messages: readonly ChatTurn[],
): Array<{ role: "user" | "model"; parts: Array<{ text: string }> }> {
  const contents: Array<{
    role: "user" | "model";
    parts: Array<{ text: string }>;
  }> = [];
  for (const message of messages) {
    const role = message.role === "assistant" ? "model" : "user";
    const last = contents[contents.length - 1];
    if (last && last.role === role) {
      const part = last.parts[0];
      if (part) part.text = `${part.text}\n\n${message.content}`;
      continue;
    }
    contents.push({ role, parts: [{ text: message.content }] });
  }
  return contents;
}

async function postJson(
  url: string,
  headers: Record<string, string>,
  body: unknown,
  timeoutMs: number,
): Promise<{ json: unknown; sample: string }> {
  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...headers,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    const timedOut =
      error instanceof Error &&
      (error.name === "AbortError" || error.name === "TimeoutError");
    throw new ProviderFailure(timedOut ? "timeout" : "network", 0);
  }

  const raw = await response.text();
  const sample = raw.slice(0, 800).toLowerCase();
  let json: unknown = null;
  if (raw) {
    try {
      json = JSON.parse(raw) as unknown;
    } catch {
      json = null;
    }
  }

  if (!response.ok) {
    throw new ProviderFailure(kindFrom(response.status, sample), response.status);
  }

  return { json, sample };
}

function requireText(text: string | null): string {
  const cleaned = text ? stripCodeFences(text) : "";
  if (!cleaned) throw new ProviderFailure("empty", 200);
  return cleaned;
}

const QUOTA_RE =
  /quota|billing|insufficient[_\s-]?credit|resource_exhausted|payment required|credit balance|out of credits|exceeded your current quota/;
const RATE_RE = /rate[\s_-]?limit|too many requests/;

function kindFrom(status: number, sample: string): FailKind {
  if (status === 429) return "rate_limit";
  if (status === 402 || QUOTA_RE.test(sample)) return "quota";
  if (RATE_RE.test(sample)) return "rate_limit";
  if (status === 401 || status === 403) return "auth";
  if (status === 408 || status >= 500) return "server";
  return "other";
}

function asFailure(error: unknown): { kind: FailKind; status: number } {
  if (error instanceof ProviderFailure) {
    return { kind: error.kind, status: error.status };
  }
  if (
    error instanceof Error &&
    (error.name === "AbortError" || error.name === "TimeoutError")
  ) {
    return { kind: "timeout", status: 0 };
  }
  return { kind: "network", status: 0 };
}

function isBenched(id: CixyLlmProvider, now: number): boolean {
  const until = benchedUntil.get(id);
  if (until === undefined) return false;
  if (until <= now) {
    benchedUntil.delete(id);
    return false;
  }
  return true;
}

function readEnv(name: string): string | undefined {
  const value = process.env[name]?.trim();
  return value ? value : undefined;
}

function modelId(
  override: string | undefined,
  fallback: string,
  pattern: RegExp,
): string {
  if (override && pattern.test(override)) return override;
  return fallback;
}

function logEvent(event: {
  msg: string;
  provider: string;
  model?: string;
  status?: number;
  kind?: string;
  sensitive: boolean;
}): void {
  console.info(JSON.stringify(event));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function geminiText(payload: unknown): string | null {
  if (!isRecord(payload) || !Array.isArray(payload.candidates)) return null;
  const first = payload.candidates[0];
  if (!isRecord(first) || !isRecord(first.content)) return null;
  if (!Array.isArray(first.content.parts)) return null;
  const texts: string[] = [];
  for (const part of first.content.parts) {
    if (!isRecord(part) || part.thought === true) continue;
    if (typeof part.text === "string" && part.text.trim()) texts.push(part.text);
  }
  const joined = texts.join("").trim();
  return joined.length > 0 ? joined : null;
}

function openAiText(payload: unknown): string | null {
  if (!isRecord(payload) || !Array.isArray(payload.choices)) return null;
  const first = payload.choices[0];
  if (!isRecord(first) || !isRecord(first.message)) return null;
  const content = first.message.content;
  if (typeof content === "string") {
    const text = content.trim();
    return text.length > 0 ? text : null;
  }
  if (!Array.isArray(content)) return null;
  const texts: string[] = [];
  for (const part of content) {
    if (isRecord(part) && typeof part.text === "string" && part.text.trim()) {
      texts.push(part.text);
    }
  }
  const joined = texts.join("").trim();
  return joined.length > 0 ? joined : null;
}

function anthropicText(payload: unknown): string | null {
  if (!isRecord(payload) || !Array.isArray(payload.content)) return null;
  const texts: string[] = [];
  for (const block of payload.content) {
    if (!isRecord(block) || block.type !== "text") continue;
    if (typeof block.text === "string" && block.text.trim()) texts.push(block.text);
  }
  const joined = texts.join("").trim();
  return joined.length > 0 ? joined : null;
}

function cloudflareText(payload: unknown): string | null {
  if (!isRecord(payload) || payload.success === false) return null;
  const result = payload.result;
  if (typeof result === "string") {
    const text = result.trim();
    return text.length > 0 ? text : null;
  }
  if (!isRecord(result)) return null;
  if (typeof result.response === "string" && result.response.trim()) {
    return result.response.trim();
  }
  return openAiText(result);
}
