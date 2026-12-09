/*
 * When people can request a shoot. Shared by the booking calendar, the
 * booking API and the studio's Availability screen.
 *
 * Your weekly hours, notice and booking window are edited in the studio and
 * stored in the database; these defaults apply until you save your own.
 * Days you block and slots already booked are hidden on top of that.
 */

export const timeSlots = [
  "09:00",
  "11:00",
  "13:00",
  "15:00",
  "17:00",
  "19:00",
  "21:00",
];

/** Day of week, Sunday = 0 (as Date.getDay()). */
export const WEEKDAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

export type Schedule = {
  /** Start times offered on each weekday, indexed by Date.getDay(). */
  weekly: string[][];
  minNoticeDays: number;
  maxDaysAhead: number;
};

export const DEFAULT_SCHEDULE: Schedule = {
  weekly: WEEKDAYS.map(() => [...timeSlots]),
  minNoticeDays: 2,
  maxDaysAhead: 180,
};

/** Fill in anything missing or invalid from a stored schedule. */
export function normalizeSchedule(raw: unknown): Schedule {
  const s = (raw ?? {}) as Partial<Schedule>;
  const weekly = WEEKDAYS.map((_, i) => {
    const day = Array.isArray(s.weekly) ? s.weekly[i] : undefined;
    return Array.isArray(day)
      ? timeSlots.filter(t => day.includes(t))
      : [...DEFAULT_SCHEDULE.weekly[i]];
  });
  const int = (v: unknown, d: number, lo: number, hi: number) => {
    const n = Math.round(Number(v));
    return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d;
  };
  return {
    weekly,
    minNoticeDays: int(s.minNoticeDays, DEFAULT_SCHEDULE.minNoticeDays, 0, 60),
    maxDaysAhead: int(s.maxDaysAhead, DEFAULT_SCHEDULE.maxDaysAhead, 7, 730),
  };
}

export const ymd = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;

/** Parse YYYY-MM-DD as a local calendar date. */
export function fromYmd(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

/** Start times on offer for a date, before bookings and blocks are removed. */
export function slotsFor(d: Date, schedule: Schedule = DEFAULT_SCHEDULE) {
  return schedule.weekly[d.getDay()] ?? [];
}

/** Inside the booking window and a working day. */
export function isBookable(
  d: Date,
  today = new Date(),
  schedule: Schedule = DEFAULT_SCHEDULE
) {
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const first = new Date(start);
  first.setDate(first.getDate() + schedule.minNoticeDays);
  const last = new Date(start);
  last.setDate(last.getDate() + schedule.maxDaysAhead);
  return d >= first && d <= last && slotsFor(d, schedule).length > 0;
}
