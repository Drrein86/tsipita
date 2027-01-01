"use client";

import type { KeyboardEvent } from "react";

/**
 * Arrow-key navigation for custom radiogroups (buttons with role="radio").
 * Native radios move+select with arrows; custom ones must too (WCAG /
 * ARIA radiogroup pattern). RTL: ArrowLeft moves to the next option
 * visually, ArrowRight to the previous — matching native RTL behaviour.
 * Attach to the radiogroup container; options need role="radio".
 */
export function radioGroupKeyDown(event: KeyboardEvent<HTMLElement>) {
  const keys = ["ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight", "Home", "End"];
  if (!keys.includes(event.key)) return;
  const group = event.currentTarget;
  const radios = [
    ...group.querySelectorAll<HTMLElement>('[role="radio"]:not([disabled])'),
  ];
  if (radios.length === 0) return;
  const current = radios.indexOf(document.activeElement as HTMLElement);
  if (current === -1) return;
  event.preventDefault();
  let next = current;
  if (event.key === "Home") next = 0;
  else if (event.key === "End") next = radios.length - 1;
  else if (event.key === "ArrowDown" || event.key === "ArrowLeft")
    next = (current + 1) % radios.length;
  else next = (current - 1 + radios.length) % radios.length;
  radios[next].focus();
  radios[next].click();
}
