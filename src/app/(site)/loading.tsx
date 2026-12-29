/**
 * No loading fallback on purpose: pages are server-rendered with the full
 * menu and prices in the initial HTML, so crawlers (and customers) never
 * see a "loading the menu" placeholder instead of content.
 */
export default function Loading() {
  return null;
}
