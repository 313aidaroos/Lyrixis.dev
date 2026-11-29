"use client";

export function PrintButton() {
  return (
    <button type="button" className="btn-primary px-4 py-2 text-sm" onClick={() => window.print()}>
      Print receipt
    </button>
  );
}
