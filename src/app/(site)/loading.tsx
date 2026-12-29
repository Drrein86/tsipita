/**
 * Reserve a full screen while the page streams in. Returning null here put
 * the footer inside the first viewport, and the arriving content then pushed
 * it below the fold — a single 0.88 layout shift on every page. A blank
 * full-height placeholder keeps the footer out of view until content lands,
 * so nothing visible moves. Crawlers still get the full server-rendered
 * menu and prices in the initial HTML; this is only the visual placeholder.
 */
export default function Loading() {
  return <div aria-hidden="true" className="min-h-[100svh]" />;
}
