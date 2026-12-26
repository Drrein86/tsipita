"use client";

import { useEffect } from "react";

/**
 * One shared, reference-counted scroll lock for every overlay (mobile menu,
 * dish dialog, cart drawer).
 *
 * Each overlay used to save `document.body.style.overflow` and restore it on
 * close. Overlays do not close in the order they opened — adding a dish
 * closes the dialog (exit animation still running) and opens the cart in the
 * same tick — so the cart saved "hidden", the dialog then restored "", and
 * closing the cart restored "hidden" for good: the page could no longer be
 * scrolled on a phone until reload. Counting holders instead of saving the
 * previous value makes any open/close order safe.
 */
let holders = 0;
let savedHtmlOverflow = "";
let savedBodyOverflow = "";

export function lockScroll(): () => void {
  if (holders === 0) {
    savedHtmlOverflow = document.documentElement.style.overflow;
    savedBodyOverflow = document.body.style.overflow;
    document.documentElement.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
  }
  holders += 1;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    holders = Math.max(0, holders - 1);
    if (holders === 0) {
      document.documentElement.style.overflow = savedHtmlOverflow;
      document.body.style.overflow = savedBodyOverflow;
    }
  };
}

/** Locks page scroll while `active` is true; always releases on unmount. */
export function useScrollLock(active: boolean) {
  useEffect(() => {
    if (!active) return;
    return lockScroll();
  }, [active]);
}
