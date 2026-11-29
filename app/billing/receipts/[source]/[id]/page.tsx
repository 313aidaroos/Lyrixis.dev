import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AppNav } from "@/components/AppNav";
import { PrintButton } from "@/components/PrintButton";
import { SiteFooter } from "@/components/SiteFooter";
import { getUser } from "@/lib/auth";
import { formatBillingDate } from "@/lib/billing-history";
import { findBillingEntry, loadBilling } from "@/lib/billing-load";

export const dynamic = "force-dynamic";

export const metadata = { title: "Receipt — Lyrixis" };

export default async function ReceiptPage({ params }: { params: Promise<{ source: string; id: string }> }) {
  const user = await getUser();
  if (!user) redirect("/login?next=/billing");
  const { source, id } = await params;
  let decoded = id;
  try {
    decoded = decodeURIComponent(id);
  } catch {
    notFound();
  }
  const billing = await loadBilling(user);
  const entry = findBillingEntry(billing, source, decoded);
  if (!entry) notFound();

  return (
    <div>
      <AppNav email={user.email} />
      <main className="mx-auto max-w-2xl px-6 py-10">
        <p className="font-mono text-xs uppercase tracking-widest text-ink-2">Lyrixis receipt</p>
        <h1 className="mt-2 font-display text-4xl font-bold">Receipt</h1>
        <article className="card mt-6 space-y-3 text-sm">
          <p><span className="text-ink-3">Date</span> <span className="text-ink">{formatBillingDate(entry.at)}</span></p>
          <p><span className="text-ink-3">Account</span> <span className="text-ink">{user.email}</span></p>
          <p><span className="text-ink-3">For</span> <span className="text-ink">{entry.description}</span></p>
          <p><span className="text-ink-3">Amount</span> <span className="text-ink">{entry.amountLabel}</span></p>
          <p><span className="text-ink-3">Method</span> <span className="text-ink">{entry.methodLabel}</span></p>
          <p><span className="text-ink-3">Reference</span> <span className="font-mono text-ink">{entry.id}</span></p>
          <p className="text-ink-3">
            {entry.method === "card"
              ? "This is the Lyrixis record of a card payment. When the card processor returns a receipt link, Billing opens that link."
              : "This is the Lyrixis record of an Ixis payment. The Apixis Wallet is the balance of record. 100 Ixis equals $1."}
          </p>
          {entry.receiptExternal && (
            <p>
              <a href={entry.receiptHref} className="text-cyan hover:underline" target="_blank" rel="noopener noreferrer">
                Open the card receipt
              </a>
            </p>
          )}
        </article>
        <div className="mt-6 flex flex-wrap gap-3 print:hidden">
          <PrintButton />
          <Link href="/billing" className="btn-secondary px-4 py-2 text-sm">Back to billing</Link>
        </div>
      </main>
      <SiteFooter />
      <style>{`@media print { header, footer, .print\\:hidden { display: none !important } body { background: white; color: black } }`}</style>
    </div>
  );
}
