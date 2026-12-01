"use client";

import { useState } from "react";
import { cancelAllAccess } from "@/app/billing/actions";

export function BillingCancel({ renewsOn }: { renewsOn: string | null }) {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const when = renewsOn ? new Date(renewsOn).toLocaleDateString("en-US", { dateStyle: "medium", timeZone: "UTC" }) : "the end of the paid period";

  if (note) return <p className="mt-3 text-sm text-cyan">{note}</p>;

  return (
    <div className="mt-4">
      {!open ? (
        <button type="button" className="btn-secondary px-4 py-2 text-sm" onClick={() => setOpen(true)}>
          Cancel All-Access
        </button>
      ) : (
        <div className="rounded-2xl border border-line p-4">
          <p className="text-sm text-ink-2">
            Cancel the next card renewal? All-Access stays on until {when}. You will not be charged again after that.
          </p>
          {error && <p className="mt-2 text-sm text-magenta">{error}</p>}
          <div className="mt-3 flex flex-wrap gap-3">
            <button
              type="button"
              className="btn-primary px-4 py-2 text-sm"
              disabled={busy}
              onClick={() => {
                setBusy(true);
                setError("");
                void cancelAllAccess()
                  .then((result) => {
                    if (result.ok) setNote(result.note);
                    else setError(result.message);
                  })
                  .catch(() => setError("Could not cancel the renewal. Email lyrixis@apixis.dev."))
                  .finally(() => setBusy(false));
              }}
            >
              {busy ? "Canceling…" : "Confirm cancel"}
            </button>
            <button type="button" className="btn-secondary px-4 py-2 text-sm" onClick={() => setOpen(false)}>
              Keep the plan
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
