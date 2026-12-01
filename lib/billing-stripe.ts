/**
 * Read-only Stripe lookups for the billing page, plus cancel-at-period-end.
 * No Stripe dashboard setting is changed. Nothing is written to the database.
 */
import { cardCheckoutReady, stripeSecret } from "@/lib/card-checkout";

export type StripeSub = {
  id: string;
  status: string;
  cancelAtPeriodEnd: boolean;
  currentPeriodEnd: number | null;
  product: string | null;
  userId: string | null;
};

export type StripeCardReceipt = {
  id: string;
  at: string;
  amountCents: number;
  description: string;
  receiptUrl: string | null;
};

async function stripeGet(path: string): Promise<{ ok: boolean; json: Record<string, unknown> }> {
  const key = stripeSecret();
  if (!key) return { ok: false, json: {} };
  const response = await fetch(`https://api.stripe.com${path}`, { headers: { authorization: `Bearer ${key}` } });
  const json = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  return { ok: response.ok, json };
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : null;
}

function receiptUrl(value: unknown): string | null {
  const charge = asRecord(value);
  const url = charge?.receipt_url;
  return typeof url === "string" && url.startsWith("https://") ? url : null;
}

export async function loadStripeBilling(customerId: string | null, sessionIds: string[]): Promise<{
  configured: boolean;
  subscriptions: StripeSub[];
  receipts: StripeCardReceipt[];
  gap: string | null;
}> {
  if (!cardCheckoutReady()) {
    return { configured: false, subscriptions: [], receipts: [], gap: null };
  }
  const receipts: StripeCardReceipt[] = [];
  let gap: string | null = null;
  for (const id of sessionIds) {
    if (!/^cs_(test|live)_/.test(id)) continue;
    const { ok, json } = await stripeGet(`/v1/checkout/sessions/${encodeURIComponent(id)}?expand[]=payment_intent.latest_charge`);
    if (!ok) {
      gap = "Stripe did not return a receipt for at least one card checkout. The printable page shows what Lyrixis stored.";
      continue;
    }
    const intent = asRecord(json.payment_intent);
    const amount = typeof json.amount_total === "number" ? json.amount_total : typeof intent?.amount === "number" ? intent.amount : 0;
    const created = typeof json.created === "number" ? new Date(json.created * 1000).toISOString() : new Date().toISOString();
    receipts.push({
      id,
      at: created,
      amountCents: amount,
      description: "Card payment",
      receiptUrl: receiptUrl(intent?.latest_charge),
    });
  }

  const subscriptions: StripeSub[] = [];
  if (customerId?.startsWith("cus_")) {
    const { ok, json } = await stripeGet(`/v1/subscriptions?customer=${encodeURIComponent(customerId)}&status=all&limit=20`);
    if (!ok) gap = gap ?? "Stripe did not return this account's subscriptions, so the next renewal date may be missing.";
    const data = Array.isArray(json.data) ? json.data : [];
    for (const item of data) {
      const sub = asRecord(item);
      if (!sub || typeof sub.id !== "string") continue;
      const metadata = asRecord(sub.metadata);
      subscriptions.push({
        id: sub.id,
        status: typeof sub.status === "string" ? sub.status : "",
        cancelAtPeriodEnd: sub.cancel_at_period_end === true,
        currentPeriodEnd: typeof sub.current_period_end === "number" ? sub.current_period_end : null,
        product: typeof metadata?.product === "string" ? metadata.product : null,
        userId: typeof metadata?.user_id === "string" ? metadata.user_id : null,
      });
    }
    const { ok: invoicesOk, json: invoices } = await stripeGet(`/v1/invoices?customer=${encodeURIComponent(customerId)}&limit=24`);
    if (invoicesOk) {
      for (const item of Array.isArray(invoices.data) ? invoices.data : []) {
        const invoice = asRecord(item);
        if (!invoice || invoice.status !== "paid" || typeof invoice.id !== "string") continue;
        const hosted = typeof invoice.hosted_invoice_url === "string" ? invoice.hosted_invoice_url : null;
        receipts.push({
          id: invoice.id,
          at: typeof invoice.created === "number" ? new Date(invoice.created * 1000).toISOString() : new Date().toISOString(),
          amountCents: typeof invoice.amount_paid === "number" ? invoice.amount_paid : 0,
          description: "All-Access card invoice",
          receiptUrl: hosted && hosted.startsWith("https://") ? hosted : null,
        });
      }
    }
  }

  return { configured: true, subscriptions, receipts, gap };
}

export async function cancelSubscriptionAtPeriodEnd(subscriptionId: string): Promise<{ ok: true; endsAt: number | null } | { ok: false; message: string }> {
  const key = stripeSecret();
  if (!key) return { ok: false, message: "Card cancel needs the card key on this server. Email lyrixis@apixis.dev and no charge was changed." };
  if (!/^sub_/.test(subscriptionId)) return { ok: false, message: "That subscription id is not a card subscription." };
  const response = await fetch(`https://api.stripe.com/v1/subscriptions/${encodeURIComponent(subscriptionId)}`, {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/x-www-form-urlencoded" },
    body: "cancel_at_period_end=true",
  });
  const json = (await response.json().catch(() => ({}))) as { current_period_end?: number; error?: { message?: string } };
  if (!response.ok) return { ok: false, message: "Stripe could not cancel the renewal. Email lyrixis@apixis.dev. Nothing else was changed." };
  return { ok: true, endsAt: typeof json.current_period_end === "number" ? json.current_period_end : null };
}
