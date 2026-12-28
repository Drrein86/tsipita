import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const HEBREW_DAYS = [
  "ראשון",
  "שני",
  "שלישי",
  "רביעי",
  "חמישי",
  "שישי",
  "שבת",
] as const;

/** Israeli mobile/landline, with or without separators. */
export function isValidIsraeliPhone(value: string): boolean {
  let digits = value.replace(/[^\d]/g, "");
  if (digits.startsWith("972")) digits = `0${digits.slice(3)}`;
  return /^0(5\d{8}|[2-4,8-9]\d{7}|7\d{8})$/.test(digits);
}

export function normalisePhone(value: string): string {
  return value.replace(/[^\d+]/g, "");
}

/** `tel:` / `wa.me` need the international form. */
export function toInternationalPhone(value: string): string {
  const digits = value.replace(/[^\d]/g, "");
  if (digits.startsWith("972")) return `+${digits}`;
  if (digits.startsWith("0")) return `+972${digits.slice(1)}`;
  return `+${digits}`;
}
