export default function SiteLoading() {
  return (
    <div
      className="bg-coal flex min-h-[70svh] items-center justify-center"
      aria-busy="true"
      aria-live="polite"
    >
      <span className="sr-only">טוען</span>
      <span className="border-brand/25 border-t-brand h-12 w-12 animate-spin rounded-full border-[3px]" />
    </div>
  );
}
