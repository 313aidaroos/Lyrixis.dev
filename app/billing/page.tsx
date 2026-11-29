import Link from "next/link";
import { redirect } from "next/navigation";
import { AppNav } from "@/components/AppNav";
import { BillingCancel } from "@/components/BillingCancel";
import { SiteFooter } from "@/components/SiteFooter";
import { requireUser } from "@/lib/auth";
import { HttpError } from "@/lib/errors";
import { ServiceUpgrade } from "@/components/ServiceUpgrade";
import { isDatabaseUnavailable } from "@/lib/service-down";
import { formatBillingDate } from "@/lib/billing-history";
import { loadBilling } from "@/lib/billing-load";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Billing — Lyrixis",
  description: "Card and Ixis payments, the next All-Access renewal, and receipts.",
};

export default async function BillingPage() {
  let user;
  let billing;
  try {
    user = await requireUser();
    billing = await loadBilling(user);
  } catch (error) {
    if (error instanceof HttpError && error.status === 401) redirect("/login?next=/billing");
    if (isDatabaseUnavailable(error)) return <ServiceUpgrade />;
    throw error;
  }

  return (
    <div>
      <AppNav email={user.email} />
      <main className="mx-auto max-w-6xl px-6 py-10">
        <p className="font-mono text-xs uppercase tracking-widest text-ink-2">Account</p>
        <h1 className="mt-2 font-display text-4xl font-bold sm:font-marquee sm:text-5xl">Billing</h1>
        <p className="mt-3 max-w-2xl text-sm text-ink-2">
          Card and Ixis payments on this Lyrixis account. 100 Ixis equals $1. The Apixis Wallet is the balance of record.
        </p>

        <section className="card mt-8">
          <h2 className="font-display text-2xl font-bold">All-Access</h2>
          <p className="mt-2 text-sm leading-relaxed text-ink-2">{billing.subscription.note}</p>
          {billing.subscription.renewsOn && (
            <p className="mt-2 text-sm text-ink">
              {billing.subscription.state === "canceling" ? "Access ends" : "Next renewal"}: {formatBillingDate(billing.subscription.renewsOn)}
            </p>
          )}
          {billing.subscription.state === "active" && <BillingCancel renewsOn={billing.subscription.renewsOn} />}
        </section>

        <section className="mt-8">
          <h2 className="font-display text-2xl font-bold">Payments</h2>
          {billing.entries.length === 0 ? (
            <div className="card mt-4">
              <p className="text-ink-2">No payments are stored for this account yet.</p>
            </div>
          ) : (
            <div className="mt-4 overflow-x-auto rounded-2xl border border-line">
              <table className="w-full text-left text-sm">
                <thead className="bg-surface text-ink-3">
                  <tr>
                    <th className="px-4 py-3 font-medium">Date</th>
                    <th className="px-4 py-3 font-medium">What it was for</th>
                    <th className="px-4 py-3 font-medium">Amount</th>
                    <th className="px-4 py-3 font-medium">Method</th>
                    <th className="px-4 py-3 font-medium">Receipt</th>
                  </tr>
                </thead>
                <tbody>
                  {billing.entries.map((entry) => (
                    <tr key={`${entry.source}:${entry.id}`} className="border-t border-line/80">
                      <td className="px-4 py-3 text-ink-2">{formatBillingDate(entry.at)}</td>
                      <td className="px-4 py-3 text-ink">{entry.description}</td>
                      <td className="px-4 py-3 text-ink-2">{entry.amountLabel}</td>
                      <td className="px-4 py-3 text-ink-2">{entry.methodLabel}</td>
                      <td className="px-4 py-3">
                        <Link
                          href={entry.receiptHref}
                          className="text-cyan hover:underline"
                          {...(entry.receiptExternal ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                        >
                          {entry.receiptExternal ? "Stripe receipt" : "Receipt"}
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {billing.gaps.length > 0 && (
          <section className="mt-8 rounded-2xl border border-gold/40 bg-gold/10 px-5 py-4">
            <h2 className="font-display text-lg font-bold text-gold">What this page cannot show yet</h2>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-ink-2">
              {billing.gaps.map((gap) => (
                <li key={gap}>{gap}</li>
              ))}
            </ul>
          </section>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
