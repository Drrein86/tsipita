import type { Order } from "@/lib/types";

/**
 * The confirmation screen reads the placed order from session storage instead
 * of a public URL, so an order's details can't be reached by guessing a
 * reference number.
 *
 * Exposed through the `useSyncExternalStore` contract: the server snapshot is
 * `null`, and the browser snapshot is parsed once on subscribe.
 */

export const LAST_ORDER_STORAGE_KEY = "tsipita.lastOrder.v2";

type Snapshot = { order: Order | null; ready: boolean };

const SERVER_SNAPSHOT: Snapshot = { order: null, ready: false };

let snapshot: Snapshot = SERVER_SNAPSHOT;
const listeners = new Set<() => void>();

export function saveLastOrder(order: Order) {
  try {
    window.sessionStorage.setItem(
      LAST_ORDER_STORAGE_KEY,
      JSON.stringify(order),
    );
  } catch {
    // Storage blocked — the confirmation page falls back to a generic state.
  }
  snapshot = { order, ready: true };
  for (const listener of listeners) listener();
}

export function subscribeLastOrder(listener: () => void): () => void {
  if (!snapshot.ready) {
    let order: Order | null = null;
    try {
      const raw = window.sessionStorage.getItem(LAST_ORDER_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Order;
        if (
          Array.isArray(parsed?.lines) &&
          parsed.lines.every((line) => Array.isArray(line.options) && Array.isArray(line.removals))
        ) {
          order = parsed;
        }
      }
    } catch {
      // Nothing to show — the generic confirmation is rendered instead.
    }
    snapshot = { order, ready: true };
  }

  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getLastOrderSnapshot(): Snapshot {
  return snapshot;
}

export function getLastOrderServerSnapshot(): Snapshot {
  return SERVER_SNAPSHOT;
}
