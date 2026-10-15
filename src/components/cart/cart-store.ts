import { MAX_LINE_QTY } from "@/lib/pricing";
import type { CartLine } from "@/lib/types";

/**
 * The cart lives in `localStorage` and is exposed through the
 * `useSyncExternalStore` contract: the server snapshot is always empty, the
 * browser snapshot is read once on subscribe, and `storage` events keep other
 * tabs in sync.
 *
 * Lines are stored already priced so the cart renders instantly, but they are
 * always re-priced against the live menu before display and by the server
 * before an order is accepted.
 */

const STORAGE_KEY = "tsipita.cart.v2";
const LEGACY_KEYS = ["tsipita.cart.v1"];

const EMPTY: CartLine[] = [];

let lines: CartLine[] = EMPTY;
let hydrated = false;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function isCartLine(value: unknown): value is CartLine {
  if (!value || typeof value !== "object") return false;
  const line = value as Partial<CartLine>;
  return (
    typeof line.key === "string" &&
    typeof line.dishId === "string" &&
    typeof line.dishName === "string" &&
    typeof line.variantId === "string" &&
    typeof line.unitPrice === "number" &&
    Array.isArray(line.options) &&
    Array.isArray(line.removals) &&
    typeof line.quantity === "number"
  );
}

function read(): CartLine[] {
  try {
    for (const key of LEGACY_KEYS) window.localStorage.removeItem(key);
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY;
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return EMPTY;
    const valid = parsed.filter(isCartLine);
    return valid.length > 0 ? valid : EMPTY;
  } catch {
    // Corrupt or blocked storage — start from an empty cart.
    return EMPTY;
  }
}

function persist() {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(lines));
  } catch {
    // Private browsing or quota — the cart still works for this session.
  }
}

function setLines(next: CartLine[]) {
  lines = next.length > 0 ? next : EMPTY;
  persist();
  emit();
}

function onStorage(event: StorageEvent) {
  if (event.key !== null && event.key !== STORAGE_KEY) return;
  lines = read();
  emit();
}

export function subscribe(listener: () => void): () => void {
  if (!hydrated) {
    lines = read();
    hydrated = true;
    window.addEventListener("storage", onStorage);
  }

  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getSnapshot(): CartLine[] {
  return lines;
}

export function getServerSnapshot(): CartLine[] {
  return EMPTY;
}

export function getHydrated(): boolean {
  return hydrated;
}

export function getServerHydrated(): boolean {
  return false;
}

/* ---------- Mutations ---------- */

const clampQty = (quantity: number) =>
  Math.min(MAX_LINE_QTY, Math.max(1, Math.floor(quantity)));

/** Adds a priced line, merging into an identical one. Returns the affected key. */
export function addLine(line: CartLine): string {
  const index = lines.findIndex((item) => item.key === line.key);
  if (index >= 0) {
    const next = [...lines];
    next[index] = {
      ...next[index],
      quantity: clampQty(next[index].quantity + line.quantity),
    };
    setLines(next);
    return line.key;
  }
  setLines([...lines, { ...line, quantity: clampQty(line.quantity) }]);
  return line.key;
}

/**
 * Swaps one line for its edited version, in place. Only the line being edited
 * changes — unless the edit makes it identical to another line, in which case
 * the two merge into one.
 */
export function replaceLine(previousKey: string, line: CartLine): string {
  const index = lines.findIndex((item) => item.key === previousKey);
  if (index < 0) return addLine(line);

  const twinIndex = lines.findIndex(
    (item, position) => position !== index && item.key === line.key,
  );

  if (twinIndex >= 0) {
    const next = lines.map((item, position) =>
      position === twinIndex
        ? { ...item, quantity: clampQty(item.quantity + line.quantity) }
        : item,
    );
    next.splice(index, 1);
    setLines(next);
    return line.key;
  }

  const next = [...lines];
  next[index] = { ...line, quantity: clampQty(line.quantity) };
  setLines(next);
  return line.key;
}

/** Replaces the whole cart, e.g. with the server's re-priced version. */
export function replaceAll(next: CartLine[]) {
  setLines(next.map((line) => ({ ...line, quantity: clampQty(line.quantity) })));
}

export function setQuantity(key: string, quantity: number) {
  setLines(
    quantity <= 0
      ? lines.filter((line) => line.key !== key)
      : lines.map((line) =>
          line.key === key ? { ...line, quantity: clampQty(quantity) } : line,
        ),
  );
}

export function removeLine(key: string) {
  setLines(lines.filter((line) => line.key !== key));
}

export function clear() {
  setLines(EMPTY);
}
