import { SiteFooter } from "@/components/SiteFooter";
import { SiteNav } from "@/components/SiteNav";
import { SERVICE_UPGRADE_MESSAGE } from "@/lib/service-down";

export function ServiceUpgrade() {
  return (
    <div>
      <SiteNav />
      <main className="mx-auto max-w-lg px-6 py-24 text-center">
        <p className="font-mono text-xs uppercase tracking-widest text-cyan">Lyrixis</p>
        <h1 className="mt-3 font-display text-3xl font-bold">Back shortly</h1>
        <p className="mt-4 text-ink-2">{SERVICE_UPGRADE_MESSAGE}</p>
      </main>
      <SiteFooter />
    </div>
  );
}
