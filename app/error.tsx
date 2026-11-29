"use client";

import { isDatabaseUnavailable, SERVICE_UPGRADE_MESSAGE } from "@/lib/service-down";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const down = isDatabaseUnavailable(error);
  return (
    <main className="mx-auto max-w-lg px-6 py-24 text-center">
      <h1 className="font-display text-3xl font-bold">{down ? "Back shortly" : "Something went wrong"}</h1>
      <p className="mt-4 text-ink-2">{down ? SERVICE_UPGRADE_MESSAGE : error.message || "Unexpected error."}</p>
      <button className="btn-primary mt-8" type="button" onClick={() => reset()}>
        Try again
      </button>
    </main>
  );
}
