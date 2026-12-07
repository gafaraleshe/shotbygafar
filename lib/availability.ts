/*
 * When people can request a shoot. Requests are confirmed by hand, so this
 * just keeps the calendar honest: no past dates, a little notice, and any
 * days you're already booked or away.
 *
 * Add a date to `blockedDates` (YYYY-MM-DD) to grey it out.
 */

export const MIN_NOTICE_DAYS = 2;
export const MAX_DAYS_AHEAD = 180;

export const blockedDates: string[] = [];

export const timeSlots = [
  "09:00",
  "11:00",
  "13:00",
  "15:00",
  "17:00",
  "19:00",
  "21:00",
];

export const ymd = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;

export function isBookable(d: Date, today = new Date()) {
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const first = new Date(start);
  first.setDate(first.getDate() + MIN_NOTICE_DAYS);
  const last = new Date(start);
  last.setDate(last.getDate() + MAX_DAYS_AHEAD);
  return d >= first && d <= last && !blockedDates.includes(ymd(d));
}
