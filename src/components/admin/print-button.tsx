"use client";

export function PrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="border-bone/20 text-bone hover:border-bone/40 rounded-full border px-4 py-2 text-sm font-bold print:hidden"
    >
      הדפסה
    </button>
  );
}
