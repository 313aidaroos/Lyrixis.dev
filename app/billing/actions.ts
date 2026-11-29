"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { subscriptionFromStripe } from "@/lib/billing-history";
import { cancelSubscriptionAtPeriodEnd, loadStripeBilling } from "@/lib/billing-stripe";

export async function cancelAllAccess(): Promise<{ ok: true; note: string } | { ok: false; message: string }> {
  const user = await requireUser();
  const stripe = await loadStripeBilling(user.stripeCustomerId, []);
  const view = subscriptionFromStripe({
    configured: stripe.configured,
    customerId: user.stripeCustomerId,
    subscriptions: stripe.subscriptions,
    userId: user.id,
  });
  if (view.state === "canceling") return { ok: true, note: view.note };
  if (view.state !== "active" || !view.subscriptionId) {
    return { ok: false, message: view.note };
  }
  const match = stripe.subscriptions.find((sub) => sub.id === view.subscriptionId);
  const active = stripe.subscriptions.filter((sub) => sub.status === "active" || sub.status === "trialing");
  const owns = Boolean(match && (match.product === "all_access" || match.userId === user.id || active.length === 1));
  if (!owns) return { ok: false, message: "That card subscription is not on this account." };

  const result = await cancelSubscriptionAtPeriodEnd(view.subscriptionId);
  if (!result.ok) return result;
  revalidatePath("/billing");
  const ends = result.endsAt ? new Date(result.endsAt * 1000).toISOString().slice(0, 10) : "the end of the paid period";
  return { ok: true, note: `All-Access will not renew. It stays on until ${ends}.` };
}
