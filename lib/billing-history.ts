/**
 * Turns rows that already exist (track unlocks, paid uploads, voice purchases,
 * voice-song payments, the payments table, Wallet history, Stripe receipts)
 * into one billing list. This file does not read or write the database.
 */

export type PayMethod = "card" | "ixis" | "allowance" | "owner" | "unknown";

export type BillingEntry = {
  id: string;
  source: "unlock" | "upload" | "voice" | "desk" | "wallet" | "payment" | "card";
  at: string;
  description: string;
  amountLabel: string;
  method: PayMethod;
  methodLabel: string;
  /** In-app printable receipt, or a Stripe receipt URL for a card charge. */
  receiptHref: string;
  receiptExternal: boolean;
};

export type SubscriptionView = {
  state: "active" | "canceling" | "none" | "unavailable";
  /** ISO date of the next charge, or the day access ends when canceling. */
  renewsOn: string | null;
  subscriptionId: string | null;
  note: string;
};

export type UnlockInput = {
  recordingPublicId: string;
  receiptId: string | null;
  unlockedAt: string;
  title?: string | null;
  artist?: string | null;
};

export type UploadInput = {
  publicId: string;
  title: string | null;
  artist: string | null;
  updatedAt: string;
};

export type VoicePurchaseInput = {
  id: string;
  sku: string;
  priceIxis: number;
  method: string;
  status: string;
  walletReceiptId: string | null;
  stripeSessionId: string | null;
  createdAt: string;
};

export type DeskPaymentInput = {
  id: string;
  sku: string;
  method: string;
  ixis: number;
  usdCents: number;
  status: string;
  receiptId: string | null;
  createdAt: string;
};

export type PaymentInput = {
  id: string;
  amountCents: number;
  currency: string;
  kind: string;
  status: string;
  createdAt: string;
  stripePaymentIntentId: string | null;
};

export type WalletHistoryInput = {
  id: string;
  kind: string;
  description: string;
  amount: number;
  createdAt: string;
};

export type CardReceiptInput = {
  id: string;
  at: string;
  amountCents: number;
  description: string;
  receiptUrl: string | null;
};

const SONG_IXIS = 300;
const SONG_CENTS = 300;

const SKU: Record<string, { name: string; ixis: number; cents: number }> = {
  "lyrixis.track.unlock": { name: "Song unlock", ixis: SONG_IXIS, cents: SONG_CENTS },
  "lyrixis.voice.setup": { name: "Voice setup", ixis: 500, cents: 500 },
  "lyrixis.voice.song": { name: "Voice song", ixis: 600, cents: 600 },
  "lyrixis.voice.take": { name: "Extra voice take", ixis: 100, cents: 100 },
  "lyrixis.voice.release": { name: "Voice release", ixis: 900, cents: 900 },
  setup: { name: "Voice setup", ixis: 500, cents: 500 },
  song: { name: "Voice song", ixis: 600, cents: 600 },
  take: { name: "Extra voice take", ixis: 100, cents: 100 },
  release: { name: "Voice release", ixis: 900, cents: 900 },
};

const SETTLED = new Set(["captured", "paid", "fulfilled", "succeeded", "complete"]);

export function payMethod(raw: string | null | undefined): PayMethod {
  const value = (raw ?? "").toLowerCase();
  if (value === "card" || value.startsWith("card:") || value.startsWith("cs_") || value.startsWith("pi_")) return "card";
  if (value === "ixis" || value === "wallet") return "ixis";
  if (value === "allowance" || value === "all_access") return "allowance";
  if (value === "owner" || value === "owner_bypass" || value === "demo") return "owner";
  return "unknown";
}

export function methodLabel(method: PayMethod): string {
  if (method === "card") return "Card";
  if (method === "ixis") return "Ixis";
  if (method === "allowance") return "All-Access allowance";
  if (method === "owner") return "Owner test pass";
  return "Not stored";
}

export function moneyUsd(cents: number): string {
  const sign = cents < 0 ? "-" : "";
  return `${sign}$${(Math.abs(cents) / 100).toFixed(2)}`;
}

export function moneyIxis(amount: number): string {
  return `${Math.abs(amount).toLocaleString("en-US")} Ixis`;
}

function songTitle(title?: string | null, artist?: string | null, fallback?: string): string {
  const name = title?.trim() || fallback || "Song";
  return artist?.trim() ? `${name} — ${artist.trim()}` : name;
}

function skuInfo(sku: string): { name: string; ixis: number; cents: number } {
  return SKU[sku] ?? { name: sku || "Lyrixis purchase", ixis: 0, cents: 0 };
}

function amountFor(method: PayMethod, ixis: number, cents: number): string {
  if (method === "card" && cents > 0) return moneyUsd(cents);
  if (method === "ixis" && ixis > 0) return moneyIxis(ixis);
  if (method === "allowance") return "Included";
  if (method === "owner") return "$0.00";
  if (ixis > 0) return moneyIxis(ixis);
  if (cents > 0) return moneyUsd(cents);
  return "Not stored";
}

function localReceipt(source: BillingEntry["source"], id: string): string {
  return `/billing/receipts/${source}/${encodeURIComponent(id)}`;
}

function cardSession(receiptId: string | null): string | null {
  if (!receiptId) return null;
  const raw = receiptId.startsWith("card:") ? receiptId.slice(5) : receiptId;
  return /^cs_(test|live)_/.test(raw) ? raw : null;
}

function entry(partial: Omit<BillingEntry, "methodLabel"> & { methodLabel?: string }): BillingEntry {
  return { ...partial, methodLabel: partial.methodLabel ?? methodLabel(partial.method) };
}

export function buildBillingEntries(input: {
  unlocks?: UnlockInput[];
  uploads?: UploadInput[];
  voicePurchases?: VoicePurchaseInput[];
  deskPayments?: DeskPaymentInput[];
  payments?: PaymentInput[];
  walletHistory?: WalletHistoryInput[];
  cardReceipts?: CardReceiptInput[];
}): BillingEntry[] {
  const byKey = new Map<string, BillingEntry>();

  const put = (key: string, row: BillingEntry) => {
    const prev = byKey.get(key);
    if (!prev) {
      byKey.set(key, row);
      return;
    }
    const keepLocal = !row.receiptExternal && (prev.source === "unlock" || prev.source === "voice" || prev.source === "desk" || prev.source === "payment");
    byKey.set(key, {
      ...row,
      id: keepLocal ? prev.id : row.id,
      source: keepLocal ? prev.source : row.source,
      description: row.description.length >= prev.description.length ? row.description : prev.description,
      amountLabel: row.amountLabel !== "Not stored" ? row.amountLabel : prev.amountLabel,
      method: row.method !== "unknown" ? row.method : prev.method,
      methodLabel: row.method !== "unknown" ? row.methodLabel : prev.methodLabel,
      receiptHref: row.receiptExternal ? row.receiptHref : prev.receiptExternal ? prev.receiptHref : keepLocal ? prev.receiptHref : row.receiptHref,
      receiptExternal: row.receiptExternal || prev.receiptExternal,
      at: row.at || prev.at,
    });
  };

  for (const card of input.cardReceipts ?? []) {
    put(`card:${card.id}`, entry({
      id: card.id,
      source: "card",
      at: card.at,
      description: card.description,
      amountLabel: moneyUsd(card.amountCents),
      method: "card",
      receiptHref: card.receiptUrl && card.receiptUrl.startsWith("https://") ? card.receiptUrl : localReceipt("card", card.id),
      receiptExternal: Boolean(card.receiptUrl && card.receiptUrl.startsWith("https://")),
    }));
  }

  for (const unlock of input.unlocks ?? []) {
    const session = cardSession(unlock.receiptId);
    const method: PayMethod = session ? "card" : unlock.receiptId ? "ixis" : "unknown";
    const key = session ? `card:${session}` : unlock.receiptId ? `receipt:${unlock.receiptId}` : `unlock:${unlock.recordingPublicId}`;
    const card = session ? (input.cardReceipts ?? []).find((item) => item.id === session) : undefined;
    put(key, entry({
      id: unlock.recordingPublicId,
      source: "unlock",
      at: unlock.unlockedAt,
      description: `Song unlock — ${songTitle(unlock.title, unlock.artist, unlock.recordingPublicId)}`,
      amountLabel: method === "card" ? moneyUsd(card?.amountCents ?? SONG_CENTS) : method === "ixis" ? moneyIxis(SONG_IXIS) : "Not stored",
      method,
      receiptHref: card?.receiptUrl && card.receiptUrl.startsWith("https://") ? card.receiptUrl : localReceipt("unlock", unlock.recordingPublicId),
      receiptExternal: Boolean(card?.receiptUrl && card.receiptUrl.startsWith("https://")),
    }));
  }

  for (const upload of input.uploads ?? []) {
    put(`upload:${upload.publicId}`, entry({
      id: upload.publicId,
      source: "upload",
      at: upload.updatedAt,
      description: `Uploaded song unlocked — ${songTitle(upload.title, upload.artist, upload.publicId)}`,
      amountLabel: "Not stored",
      method: "unknown",
      receiptHref: localReceipt("upload", upload.publicId),
      receiptExternal: false,
    }));
  }

  for (const purchase of input.voicePurchases ?? []) {
    if (!SETTLED.has(purchase.status)) continue;
    const info = skuInfo(purchase.sku);
    const method = payMethod(purchase.method);
    const session = cardSession(purchase.stripeSessionId);
    const key = session ? `card:${session}` : purchase.walletReceiptId ? `receipt:${purchase.walletReceiptId}` : `voice:${purchase.id}`;
    put(key, entry({
      id: purchase.id,
      source: "voice",
      at: purchase.createdAt,
      description: info.name,
      amountLabel: amountFor(method, purchase.priceIxis || info.ixis, info.cents),
      method,
      receiptHref: localReceipt("voice", purchase.id),
      receiptExternal: false,
    }));
  }

  for (const payment of input.deskPayments ?? []) {
    if (!SETTLED.has(payment.status)) continue;
    const info = skuInfo(payment.sku);
    const method = payMethod(payment.method);
    const key = payment.receiptId ? `receipt:${payment.receiptId}` : `desk:${payment.id}`;
    put(key, entry({
      id: payment.id,
      source: "desk",
      at: payment.createdAt,
      description: info.name,
      amountLabel: amountFor(method, payment.ixis || info.ixis, payment.usdCents || info.cents),
      method,
      receiptHref: localReceipt("desk", payment.id),
      receiptExternal: false,
    }));
  }

  for (const payment of input.payments ?? []) {
    if (!SETTLED.has(payment.status)) continue;
    const key = payment.stripePaymentIntentId ? `pi:${payment.stripePaymentIntentId}` : `payment:${payment.id}`;
    put(key, entry({
      id: payment.id,
      source: "payment",
      at: payment.createdAt,
      description: payment.kind.replace(/_/g, " "),
      amountLabel: moneyUsd(payment.amountCents),
      method: "card",
      receiptHref: localReceipt("payment", payment.id),
      receiptExternal: false,
    }));
  }

  for (const item of input.walletHistory ?? []) {
    const key = `receipt:${item.id}`;
    const spend = item.amount < 0 || /spend|redeem|capture/i.test(item.kind);
    put(key, entry({
      id: item.id,
      source: "wallet",
      at: item.createdAt,
      description: item.description || (spend ? "Ixis payment" : "Ixis purchase"),
      amountLabel: moneyIxis(item.amount),
      method: "ixis",
      receiptHref: localReceipt("wallet", item.id),
      receiptExternal: false,
    }));
  }

  return [...byKey.values()].sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : a.description.localeCompare(b.description)));
}

export function formatBillingDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Date not stored";
  return new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" }).format(date);
}

export function subscriptionFromStripe(input: {
  configured: boolean;
  customerId: string | null;
  subscriptions: { id: string; status: string; cancelAtPeriodEnd: boolean; currentPeriodEnd: number | null; product: string | null; userId: string | null }[];
  userId: string;
}): SubscriptionView {
  if (!input.configured) {
    return {
      state: "unavailable",
      renewsOn: null,
      subscriptionId: null,
      note: "Card renewal is checked on Stripe. This server has no card key, so a next renewal date cannot be read. No Stripe setting was changed.",
    };
  }
  if (!input.customerId) {
    return {
      state: "none",
      renewsOn: null,
      subscriptionId: null,
      note: "No card customer is stored on this Lyrixis account, so there is no card All-Access renewal to show. An All-Access plan paid in Ixis is not stored in a Lyrixis table.",
    };
  }
  const mine = input.subscriptions.filter((sub) => sub.status === "active" || sub.status === "trialing");
  const match = mine.find((sub) => sub.product === "all_access" || sub.userId === input.userId) ?? (mine.length === 1 ? mine[0] : undefined);
  if (!match) {
    return {
      state: "none",
      renewsOn: null,
      subscriptionId: null,
      note: "No active card All-Access subscription is on this account. An Ixis plan renewal is not stored here.",
    };
  }
  const renewsOn = match.currentPeriodEnd ? new Date(match.currentPeriodEnd * 1000).toISOString() : null;
  if (match.cancelAtPeriodEnd) {
    return {
      state: "canceling",
      renewsOn,
      subscriptionId: match.id,
      note: renewsOn
        ? `All-Access is canceled and stays on until ${formatBillingDate(renewsOn)}. It will not renew.`
        : "All-Access is canceled and will not renew. Stripe did not return the end date.",
    };
  }
  return {
    state: "active",
    renewsOn,
    subscriptionId: match.id,
    note: renewsOn
      ? `Next card renewal is ${formatBillingDate(renewsOn)}. Cancel stops the next charge. Access stays on until that date.`
      : "All-Access is active. Stripe did not return the next renewal date.",
  };
}
