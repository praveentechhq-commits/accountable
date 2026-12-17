// Money, dates, times and percentages (docs/spec.md section 7.7).
import { differenceInCalendarDays, format } from "date-fns";

/** A plain date such as "2026-12-17", read as a local date (never shifted by time zone). */
export function parseDate(iso: string): Date {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function toIsoDate(d: Date): string {
  return format(d, "yyyy-MM-dd");
}

/** $12,500 and $0: no cents. */
export function money(value: number): string {
  const sign = value < 0 ? "-" : "";
  return sign + "$" + Math.round(Math.abs(value)).toLocaleString("en-US");
}

/** $950, $12.5k, $100k, $1.2M: where space is tight, on cards and charts. */
export function shortMoney(value: number): string {
  const one = (n: number) => String(Math.round(n * 10) / 10);
  const abs = Math.abs(value);
  const sign = value < 0 ? "-" : "";
  if (abs >= 999_950) return sign + "$" + one(abs / 1e6) + "M";
  if (abs >= 1000) return sign + "$" + one(abs / 1e3) + "k";
  return sign + "$" + Math.round(abs);
}

/** Dec 17, 2026 */
export function formatDate(iso: string): string {
  return format(parseDate(iso), "MMM d, yyyy");
}

/** Dec 17 in the current year, Dec 17, 2027 otherwise. */
export function shortDate(iso: string, todayIso: string): string {
  const d = parseDate(iso);
  return d.getFullYear() === parseDate(todayIso).getFullYear()
    ? format(d, "MMM d")
    : format(d, "MMM d, yyyy");
}

/** Thursday, December 17, 2026 */
export function longDate(iso: string): string {
  return format(parseDate(iso), "EEEE, MMMM d, yyyy");
}

/** 2:30 PM, in local time. */
export function formatTime(isoDateTime: string): string {
  return format(new Date(isoDateTime), "h:mm a");
}

/** Dec 17, 2026, 2:30 PM, in local time. */
export function formatDateTime(isoDateTime: string): string {
  return format(new Date(isoDateTime), "MMM d, yyyy, h:mm a");
}

function plural(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? "" : "s"}`;
}

/** "2 hours ago", then a date once it's more than a week old. */
export function relativeTime(isoDateTime: string, now: Date = new Date()): string {
  const then = new Date(isoDateTime);
  const minutes = Math.floor((now.getTime() - then.getTime()) / 60000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${plural(minutes, "minute")} ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${plural(hours, "hour")} ago`;
  const days = Math.floor(hours / 24);
  if (days <= 7) return `${plural(days, "day")} ago`;
  return format(then, "MMM d, yyyy");
}

export type DueKind = "overdue" | "today" | "soon";

/** "3 days overdue", "1 day overdue", "Today", "Mon, Dec 22". */
export function dueLabel(dueIso: string, todayIso: string): { kind: DueKind; text: string } {
  const n = differenceInCalendarDays(parseDate(dueIso), parseDate(todayIso));
  if (n < 0) return { kind: "overdue", text: `${plural(-n, "day")} overdue` };
  if (n === 0) return { kind: "today", text: "Today" };
  return { kind: "soon", text: format(parseDate(dueIso), "EEE, MMM d") };
}

/** 40% */
export function percent(value: number): string {
  return `${Math.round(value)}%`;
}
