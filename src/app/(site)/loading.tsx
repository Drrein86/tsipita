/** Branded skeleton while a page streams in — never a blank black screen. */
export default function Loading() {
  return (
    <div aria-busy="true" aria-label="טוען" className="bg-coal min-h-[70svh] px-5 pt-16 sm:px-6">
      <div className="mx-auto max-w-7xl">
        <div className="bg-bone/10 h-14 w-64 max-w-full animate-pulse rounded-2xl" />
        <div className="bg-bone/8 mt-4 h-5 w-96 max-w-full animate-pulse rounded-full" />
        <div className="mt-12 grid gap-5 min-[520px]:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <div
              key={index}
              className="border-bone/10 bg-ink/80 overflow-hidden rounded-[var(--radius-card)] border"
            >
              <div className="bg-bone/8 aspect-[4/3] animate-pulse" />
              <div className="space-y-3 p-5">
                <div className="bg-bone/10 h-7 w-2/3 animate-pulse rounded-lg" />
                <div className="bg-bone/8 h-4 w-full animate-pulse rounded-full" />
                <div className="bg-brand/25 h-12 w-full animate-pulse rounded-full" />
              </div>
            </div>
          ))}
        </div>
        <p className="sr-only" role="status">
          טוען את התפריט…
        </p>
      </div>
    </div>
  );
}
