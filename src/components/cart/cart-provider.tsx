"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";

import * as cartStore from "@/components/cart/cart-store";
import { trackAddToCart } from "@/components/layout/google-analytics";
import { lineTotal } from "@/lib/pricing";
import type { CartLine } from "@/lib/types";

type CartContextValue = {
  /** `false` until localStorage has been read, so SSR and client markup match. */
  hydrated: boolean;
  lines: CartLine[];
  itemCount: number;
  subtotal: number;
  isOpen: boolean;
  /** Key of the line touched by the last add — drives the confirmation pulse. */
  lastAddedKey: string | null;
  addLine: (line: CartLine) => void;
  replaceLine: (previousKey: string, line: CartLine) => void;
  replaceAll: (lines: CartLine[]) => void;
  setQuantity: (key: string, quantity: number) => void;
  removeLine: (key: string) => void;
  clear: () => void;
  openCart: () => void;
  closeCart: () => void;
};

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const lines = useSyncExternalStore(
    cartStore.subscribe,
    cartStore.getSnapshot,
    cartStore.getServerSnapshot,
  );
  const hydrated = useSyncExternalStore(
    cartStore.subscribe,
    cartStore.getHydrated,
    cartStore.getServerHydrated,
  );

  const [isOpen, setIsOpen] = useState(false);
  const [lastAddedKey, setLastAddedKey] = useState<string | null>(null);
  const pulseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (pulseTimer.current) clearTimeout(pulseTimer.current);
    },
    [],
  );

  const pulse = useCallback((key: string) => {
    setLastAddedKey(key);
    if (pulseTimer.current) clearTimeout(pulseTimer.current);
    pulseTimer.current = setTimeout(() => setLastAddedKey(null), 1800);
  }, []);

  const addLine = useCallback(
    (line: CartLine) => {
      pulse(cartStore.addLine(line));
      // Menu data only: the line's free-text note never leaves the browser.
      trackAddToCart({
        item_id: line.dishId,
        item_name: line.dishName,
        item_variant: line.variantLabel,
        price: line.unitPrice,
        quantity: line.quantity,
      });
    },
    [pulse],
  );
  const replaceLine = useCallback(
    (previousKey: string, line: CartLine) =>
      pulse(cartStore.replaceLine(previousKey, line)),
    [pulse],
  );

  const openCart = useCallback(() => setIsOpen(true), []);
  const closeCart = useCallback(() => setIsOpen(false), []);

  const value = useMemo<CartContextValue>(
    () => ({
      hydrated,
      lines,
      itemCount: lines.reduce((sum, line) => sum + line.quantity, 0),
      subtotal: lines.reduce((sum, line) => sum + lineTotal(line), 0),
      isOpen,
      lastAddedKey,
      addLine,
      replaceLine,
      replaceAll: cartStore.replaceAll,
      setQuantity: cartStore.setQuantity,
      removeLine: cartStore.removeLine,
      clear: cartStore.clear,
      openCart,
      closeCart,
    }),
    [hydrated, lines, isOpen, lastAddedKey, addLine, replaceLine, openCart, closeCart],
  );

  return <CartContext value={value}>{children}</CartContext>;
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error("useCart must be used inside <CartProvider>");
  }
  return context;
}
