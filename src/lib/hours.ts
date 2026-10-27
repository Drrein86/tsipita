import type { OpeningHour, SiteSettings, SpecialHour } from "./types";
import { HEBREW_DAYS } from "./utils";

/**
 * Opening hours, evaluated in Israel time no matter where the server runs.
 * A shift whose closing time is earlier than its opening time runs past
 * midnight (e.g. מוצאי שבת 19:30–01:00).
 */

export const TIME_ZONE = "Asia/Jerusalem";

type Shift = { opens: number; closes: number; overnight: boolean };

export type IsraelClock = {
  /** YYYY-MM-DD in Israel. */
  date: string;
  /** 0 = Sunday. */
  day: number;
  /** Minutes since local midnight. */
  minutes: number;
};

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function israelClock(now: Date): IsraelClock {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    weekday: "short",
  }).formatToParts(now);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return {
    date: `${get("year")}-${get("month")}-${get("day")}`,
    day: WEEKDAYS.indexOf(get("weekday")),
    minutes: Number(get("hour")) * 60 + Number(get("minute")),
  };
}

export function parseTime(value: string | null): number | null {
  if (!value) return null;
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

function formatMinutes(minutes: number): string {
  const h = Math.floor(minutes / 60) % 24;
  const m = minutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function toShift(opens: string | null, closes: string | null): Shift | null {
  const start = parseTime(opens);
  const end = parseTime(closes);
  if (start === null || end === null || start === end) return null;
  return { opens: start, closes: end, overnight: end < start };
}

function addDays(date: string, days: number): string {
  const value = new Date(`${date}T12:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

function weekdayOf(date: string): number {
  return new Date(`${date}T12:00:00Z`).getUTCDay();
}

type Schedule = Pick<SiteSettings, "openingHours" | "specialHours">;

/** The shift that starts on this calendar date, after holiday overrides. */
export function shiftFor(schedule: Schedule, date: string): { shift: Shift | null; special: SpecialHour | null } {
  const special = schedule.specialHours.find((item) => item.date === date) ?? null;
  if (special) {
    return { shift: special.isClosed ? null : toShift(special.opens, special.closes), special };
  }
  const weekly: OpeningHour | undefined = schedule.openingHours.find(
    (hour) => hour.day === weekdayOf(date),
  );
  return { shift: weekly ? toShift(weekly.opens, weekly.closes) : null, special: null };
}

/** True when the owner entered at least one opening time. */
export function hoursConfigured(schedule: Schedule): boolean {
  return (
    schedule.openingHours.some((hour) => toShift(hour.opens, hour.closes) !== null) ||
    schedule.specialHours.some((item) => !item.isClosed && toShift(item.opens, item.closes) !== null)
  );
}

export type OpenState =
  | { configured: false; open: true }
  | { configured: true; open: true; closesAt: string }
  | { configured: true; open: false; nextOpening: string | null; specialLabel: string | null };

export function openState(schedule: Schedule, now: Date): OpenState {
  if (!hoursConfigured(schedule)) return { configured: false, open: true };

  const clock = israelClock(now);
  const today = shiftFor(schedule, clock.date);
  if (today.shift) {
    const { opens, closes, overnight } = today.shift;
    if (clock.minutes >= opens && (overnight || clock.minutes < closes)) {
      return { configured: true, open: true, closesAt: formatMinutes(closes) };
    }
  }

  const yesterday = shiftFor(schedule, addDays(clock.date, -1));
  if (yesterday.shift?.overnight && clock.minutes < yesterday.shift.closes) {
    return { configured: true, open: true, closesAt: formatMinutes(yesterday.shift.closes) };
  }

  return {
    configured: true,
    open: false,
    nextOpening: nextOpening(schedule, clock),
    specialLabel: today.special?.isClosed ? today.special.label : null,
  };
}

function nextOpening(schedule: Schedule, clock: IsraelClock): string | null {
  for (let offset = 0; offset < 8; offset += 1) {
    const date = addDays(clock.date, offset);
    const { shift } = shiftFor(schedule, date);
    if (!shift) continue;
    if (offset === 0 && shift.opens <= clock.minutes) continue;
    const time = formatMinutes(shift.opens);
    if (offset === 0) return `היום ב־${time}`;
    if (offset === 1) return `מחר ב־${time}`;
    return `ביום ${HEBREW_DAYS[weekdayOf(date)]} ב־${time}`;
  }
  return null;
}

export type OrderingState =
  | { ok: true; hoursConfigured: boolean }
  | { ok: false; reason: "paused" | "closed"; message: string };

/** The single rule for "may a guest place an order right now" — used by page and server alike. */
export function orderingState(
  settings: Pick<SiteSettings, "acceptingOrders" | "closedMessage" | "openingHours" | "specialHours">,
  now: Date,
): OrderingState {
  if (!settings.acceptingOrders) {
    return {
      ok: false,
      reason: "paused",
      message: settings.closedMessage ?? "ההזמנות סגורות כרגע. נשמח לראות אותך בהמשך.",
    };
  }
  const state = openState(settings, now);
  if (!state.open) {
    const parts = [
      state.specialLabel ? `המסעדה סגורה היום (${state.specialLabel}).` : "המסעדה סגורה כרגע.",
      state.nextOpening ? `נפתחים ${state.nextOpening}.` : "",
    ];
    return { ok: false, reason: "closed", message: parts.filter(Boolean).join(" ") };
  }
  return { ok: true, hoursConfigured: state.configured };
}
