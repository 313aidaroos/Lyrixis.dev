import type { ReactNode } from "react";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteNav } from "@/components/SiteNav";

export type LegalSection = { heading: string; body: ReactNode[] };

export function LegalPage({ title, updated, intro, sections }: { title: string; updated: string; intro: ReactNode; sections: LegalSection[] }) {
  return (
    <div>
      <SiteNav />
      <main className="mx-auto max-w-3xl px-6 py-16">
        <p className="font-mono text-[11px] uppercase tracking-widest text-ink-3" role="status">
          In force. Counsel review is ongoing.
        </p>
        <h1 className="mt-3 text-4xl font-semibold text-ink">{title}</h1>
        <p className="mt-2 text-sm text-ink-3">Last updated {updated}</p>
        <div className="mt-8 space-y-4 text-base leading-7 text-ink-2">{intro}</div>
        {sections.map((s, i) => (
          <section key={s.heading} className="mt-10" id={`s${i + 1}`}>
            <h2 className="text-xl font-semibold text-ink">
              {i + 1}. {s.heading}
            </h2>
            <div className="mt-3 space-y-3 text-base leading-7 text-ink-2">
              {s.body.map((p, j) => (
                <p key={j}>{p}</p>
              ))}
            </div>
          </section>
        ))}
      </main>
      <SiteFooter />
    </div>
  );
}

export const LEGAL_ENTITY = "Apixis Dev LLC";
export const LEGAL_PLACE = "Peoria, Illinois";
export const LEGAL_EMAIL = "lyrixis@apixis.dev";
export const LEGAL_UPDATED = "December 1, 2026";
