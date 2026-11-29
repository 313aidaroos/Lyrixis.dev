import { walletBalance } from "@/lib/apixis-wallet";
import { apixisOwner } from "@/lib/apixis-login";
import { createAdminClient } from "@/lib/supabase/admin";
import type { AppUser } from "@/types";
import {
  buildBillingEntries,
  subscriptionFromStripe,
  type BillingEntry,
  type CardReceiptInput,
  type DeskPaymentInput,
  type PaymentInput,
  type SubscriptionView,
  type UnlockInput,
  type UploadInput,
  type VoicePurchaseInput,
  type WalletHistoryInput,
} from "@/lib/billing-history";
import { loadStripeBilling } from "@/lib/billing-stripe";

export type BillingPageData = {
  entries: BillingEntry[];
  gaps: string[];
  subscription: SubscriptionView;
};

type QueryError = { message?: string } | null;

function missing(error: QueryError): boolean {
  const message = error?.message ?? "";
  return /does not exist|schema cache|could not find the table|relation|column/i.test(message);
}

async function rows<T>(
  label: string,
  run: () => PromiseLike<{ data: T[] | null; error: QueryError }>,
  gaps: string[],
): Promise<T[]> {
  try {
    const { data, error } = await run();
    if (error) {
      gaps.push(missing(error) ? `${label} is not in this database, so those payments are not listed.` : `${label} could not be read.`);
      return [];
    }
    return data ?? [];
  } catch {
    gaps.push(`${label} could not be read.`);
    return [];
  }
}

export async function loadBilling(user: AppUser): Promise<BillingPageData> {
  const gaps: string[] = [];
  const admin = createAdminClient();

  const unlockRows = await rows<{ recording_public_id: string; receipt_id: string | null; unlocked_at: string }>(
    "Song unlocks (track_unlocks)",
    () => admin.from("track_unlocks").select("recording_public_id, receipt_id, unlocked_at").eq("user_id", user.id),
    gaps,
  );
  const recordingIds = unlockRows.map((row) => row.recording_public_id).filter(Boolean);
  const titles = new Map<string, { title: string; artist: string }>();
  if (recordingIds.length) {
    const catalog = await rows<{ public_id: string; title: string; artist: string }>(
      "Catalog titles",
      () => admin.from("catalog_recordings").select("public_id, title, artist").in("public_id", recordingIds),
      gaps,
    );
    for (const row of catalog) titles.set(row.public_id, { title: row.title, artist: row.artist });
  }

  const unlocks: UnlockInput[] = unlockRows.map((row) => ({
    recordingPublicId: row.recording_public_id,
    receiptId: row.receipt_id,
    unlockedAt: row.unlocked_at,
    title: titles.get(row.recording_public_id)?.title ?? null,
    artist: titles.get(row.recording_public_id)?.artist ?? null,
  }));

  const uploads: UploadInput[] = (
    await rows<{ public_id: string; title: string | null; artist: string | null; updated_at: string }>(
      "Uploaded songs",
      () => admin.from("tracks").select("public_id, title, artist, updated_at").eq("user_id", user.id).eq("paid", true),
      gaps,
    )
  ).map((row) => ({ publicId: row.public_id, title: row.title, artist: row.artist, updatedAt: row.updated_at }));
  if (uploads.length) {
    gaps.push("Uploaded songs only store that they are unlocked. The payment time, amount, and card-or-Ixis method are not on the song row. The date below is the song's last update.");
  }

  const voicePurchases: VoicePurchaseInput[] = (
    await rows<{
      id: string;
      sku: string;
      price_ixis: number;
      method: string;
      status: string;
      wallet_receipt_id: string | null;
      stripe_session_id: string | null;
      created_at: string;
    }>(
      "Voice purchases",
      () =>
        admin
          .from("voice_purchases")
          .select("id, sku, price_ixis, method, status, wallet_receipt_id, stripe_session_id, created_at")
          .eq("user_id", user.id),
      gaps,
    )
  ).map((row) => ({
    id: row.id,
    sku: row.sku,
    priceIxis: row.price_ixis,
    method: row.method,
    status: row.status,
    walletReceiptId: row.wallet_receipt_id,
    stripeSessionId: row.stripe_session_id,
    createdAt: row.created_at,
  }));

  const deskPayments: DeskPaymentInput[] = (
    await rows<{
      id: string;
      sku: string;
      method: string;
      ixis: number;
      usd_cents: number;
      status: string;
      receipt_id: string | null;
      created_at: string;
    }>(
      "Voice-song payments",
      () => admin.from("voice_song_payments").select("id, sku, method, ixis, usd_cents, status, receipt_id, created_at").eq("user_id", user.id),
      gaps,
    )
  ).map((row) => ({
    id: row.id,
    sku: row.sku,
    method: row.method,
    ixis: row.ixis,
    usdCents: row.usd_cents,
    status: row.status,
    receiptId: row.receipt_id,
    createdAt: row.created_at,
  }));

  const payments: PaymentInput[] = (
    await rows<{
      id: string;
      amount_cents: number;
      currency: string;
      kind: string;
      status: string;
      created_at: string;
      stripe_payment_intent_id: string | null;
    }>(
      "Card payment rows",
      () => admin.from("payments").select("id, amount_cents, currency, kind, status, created_at, stripe_payment_intent_id").eq("user_id", user.id),
      gaps,
    )
  ).map((row) => ({
    id: row.id,
    amountCents: Number(row.amount_cents),
    currency: row.currency,
    kind: row.kind,
    status: row.status,
    createdAt: row.created_at,
    stripePaymentIntentId: row.stripe_payment_intent_id,
  }));
  if (!payments.length && !gaps.some((gap) => gap.startsWith("Card payment rows"))) {
    gaps.push("The payments table has no rows for this account. Lyrixis does not write card charges there today. Card song unlocks are read from track_unlocks (receipt ids that start with card:) and from Stripe when a card key is set.");
  }

  const walletHistory: WalletHistoryInput[] = [];
  try {
    const owner = await apixisOwner(user.email);
    if (!owner) {
      gaps.push("Wallet history needs an Apixis ID or an email on the session. None was available.");
    } else {
      const balance = await walletBalance(owner, { history: 50 });
      for (const item of balance.history ?? []) {
        walletHistory.push({
          id: item.id,
          kind: item.kind,
          description: item.description,
          amount: item.amount,
          createdAt: item.createdAt,
        });
      }
    }
  } catch {
    gaps.push("Apixis Wallet history could not be loaded. Ixis purchases and spends that exist only in the Wallet are missing from this list. The balance of record is still the Wallet.");
  }

  const sessionIds = [
    ...unlocks.map((row) => (row.receiptId?.startsWith("card:") ? row.receiptId.slice(5) : "")),
    ...voicePurchases.map((row) => row.stripeSessionId ?? ""),
  ].filter((id) => /^cs_(test|live)_/.test(id));

  const stripe = await loadStripeBilling(user.stripeCustomerId, sessionIds);
  if (stripe.gap) gaps.push(stripe.gap);
  const cardReceipts: CardReceiptInput[] = stripe.receipts;
  const missingCardUrl = cardReceipts.some((row) => !row.receiptUrl);
  if (stripe.configured && missingCardUrl) {
    gaps.push("Stripe did not return a receipt URL for every card charge. Those rows link to a Lyrixis receipt page instead.");
  }
  if (!stripe.configured && sessionIds.length) {
    gaps.push("Card receipt links need the card key on this server. The stored card checkout id is on the Lyrixis receipt page. No environment variable was changed.");
  }

  const entries = buildBillingEntries({ unlocks, uploads, voicePurchases, deskPayments, payments, walletHistory, cardReceipts });
  if (!entries.length) {
    gaps.push("No Lyrixis payment rows were found for this account. A purchase that lives only in the Apixis Wallet appears here when that history call succeeds.");
  }

  const subscription = subscriptionFromStripe({
    configured: stripe.configured,
    customerId: user.stripeCustomerId,
    subscriptions: stripe.subscriptions,
    userId: user.id,
  });

  return { entries, gaps: [...new Set(gaps)], subscription };
}

export function findBillingEntry(data: BillingPageData, source: string, id: string): BillingEntry | undefined {
  return data.entries.find((entry) => entry.source === source && entry.id === id);
}
