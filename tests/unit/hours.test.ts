import { describe, expect, it } from "vitest";

import { israelClock, openState, orderingState } from "@/lib/hours";
import type { OpeningHour, SpecialHour } from "@/lib/types";

function week(overrides: Partial<Record<number, [string, string] | null>>): OpeningHour[] {
  return [0, 1, 2, 3, 4, 5, 6].map((day) => {
    const shift = overrides[day];
    return { day, opens: shift?.[0] ?? null, closes: shift?.[1] ?? null };
  });
}

// January 2027 is winter time (UTC+2). 2027-01-05 is a Tuesday.
const TUE_NOON = new Date("2027-01-05T10:00:00Z");

describe("israel clock", () => {
  it("reads the local date, weekday and minutes in winter", () => {
    expect(israelClock(TUE_NOON)).toEqual({ date: "2027-01-05", day: 2, minutes: 12 * 60 });
  });

  it("follows daylight saving time in summer", () => {
    // 2027-07-06 is a Tuesday, UTC+3.
    expect(israelClock(new Date("2027-07-06T09:00:00Z"))).toEqual({ date: "2027-07-06", day: 2, minutes: 12 * 60 });
  });
});

describe("opening hours", () => {
  const schedule = { openingHours: week({ 2: ["12:00", "22:00"], 3: ["12:00", "22:00"], 6: ["19:30", "01:00"] }), specialHours: [] };

  it("treats a site with no hours entered as open", () => {
    expect(openState({ openingHours: week({}), specialHours: [] }, TUE_NOON)).toEqual({ configured: false, open: true });
  });

  it("is open inside a shift", () => {
    expect(openState(schedule, TUE_NOON)).toMatchObject({ open: true, closesAt: "22:00" });
  });

  it("is closed before opening and names today's opening", () => {
    const state = openState(schedule, new Date("2027-01-05T09:59:00Z"));
    expect(state).toMatchObject({ open: false, nextOpening: "היום ב־12:00" });
  });

  it("is closed exactly at closing time and names tomorrow", () => {
    const state = openState(schedule, new Date("2027-01-05T20:00:00Z"));
    expect(state).toMatchObject({ open: false, nextOpening: "מחר ב־12:00" });
  });

  it("keeps an overnight Saturday shift open after midnight", () => {
    // Saturday 2027-01-09 shift 19:30–01:00; 00:30 Sunday local.
    expect(openState(schedule, new Date("2027-01-09T22:30:00Z"))).toMatchObject({ open: true, closesAt: "01:00" });
    expect(openState(schedule, new Date("2027-01-09T23:30:00Z")).open).toBe(false);
  });

  it("lets a holiday override the weekly schedule", () => {
    const holiday: SpecialHour = { id: "h", date: "2027-01-05", label: "חג", isClosed: true, opens: null, closes: null };
    const state = openState({ ...schedule, specialHours: [holiday] }, TUE_NOON);
    expect(state).toMatchObject({ open: false, specialLabel: "חג" });
  });

  it("lets special hours open a normally closed day", () => {
    // Sunday 2027-01-10 has no weekly hours.
    const special: SpecialHour = { id: "s", date: "2027-01-10", label: null, isClosed: false, opens: "10:00", closes: "14:00" };
    const sundayNoon = new Date("2027-01-10T10:00:00Z");
    expect(openState(schedule, sundayNoon).open).toBe(false);
    expect(openState({ ...schedule, specialHours: [special] }, sundayNoon).open).toBe(true);
  });
});

describe("ordering state", () => {
  const base = { acceptingOrders: true, closedMessage: null, openingHours: week({ 2: ["12:00", "22:00"] }), specialHours: [] };

  it("accepts orders while open", () => {
    expect(orderingState(base, TUE_NOON).ok).toBe(true);
  });

  it("refuses while closed and explains when it reopens", () => {
    const state = orderingState(base, new Date("2027-01-05T21:00:00Z"));
    expect(state.ok).toBe(false);
    if (!state.ok) expect(state.message).toContain("המסעדה סגורה כרגע");
  });

  it("the manual pause wins over open hours and shows the owner's message", () => {
    const state = orderingState({ ...base, acceptingOrders: false, closedMessage: "סגור לאירוע פרטי" }, TUE_NOON);
    expect(state).toEqual({ ok: false, reason: "paused", message: "סגור לאירוע פרטי" });
  });
});
