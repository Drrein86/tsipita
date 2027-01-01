"use client";
import { useEffect, type RefObject } from "react";
const SEL =
  'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';
/** Keeps Tab focus inside an open dialog/drawer and restores focus on close. */
export function useFocusTrap(ref: RefObject<HTMLElement | null>, active = true) {
  useEffect(() => {
    if (!active) return;
    const root = ref.current;
    if (!root) return;
    const opener =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Tab") return;
      const items = [...root.querySelectorAll<HTMLElement>(SEL)].filter(
        (el) => el.offsetParent !== null || el === document.activeElement,
      );
      if (items.length === 0) {
        e.preventDefault();
        root.focus();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === root)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("keydown", onKey, true);
      // Restore only when focus is still ours (inside the closing panel, or
      // lost to <body>). If another dialog already took focus — e.g. the
      // cart drawer opening as the dish dialog exits — stealing it back to
      // the opener would leave the new dialog unfocused.
      const current = document.activeElement;
      const ours =
        !current || current === document.body || root.contains(current);
      if (ours && opener?.isConnected) opener.focus();
    };
  }, [ref, active]);
}
