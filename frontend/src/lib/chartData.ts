// Shapes the dashboard's figures for its charts (spec 6.4 and 7.6).
import { addMonths, format } from "date-fns";
import type { Dashboard } from "../api/types";
import { parseDate } from "./format";

export type MonthPoint = {
  month: string; // "2026-12"
  label: string; // "Dec"
  year: string | null; // "2026" on the first month and on January
  long: string; // "December 2026"
  value: number;
  count: number;
  partial: boolean; // this month, still under way
};

/** This month and the 11 before it, with zero for a month the server left out. */
export function monthPoints(months: Dashboard["months"], today: string): MonthPoint[] {
  const known = new Map(months.map((m) => [m.month, m]));
  const thisMonth = parseDate(`${today.slice(0, 7)}-01`);
  return Array.from({ length: 12 }, (_, i) => {
    const start = addMonths(thisMonth, i - 11);
    const key = format(start, "yyyy-MM");
    const found = known.get(key);
    return {
      month: key,
      label: format(start, "MMM"),
      year: i === 0 || start.getMonth() === 0 ? format(start, "yyyy") : null,
      long: format(start, "MMMM yyyy"),
      value: found?.value ?? 0,
      count: found?.count ?? 0,
      partial: i === 11,
    };
  });
}

export type FunnelRow = Dashboard["funnel"][number] & { width: number };

/** Each bar's width, as a percentage of the largest bar. */
export function funnelRows(funnel: Dashboard["funnel"]): FunnelRow[] {
  const largest = Math.max(0, ...funnel.map((f) => f.value));
  return funnel.map((f) => ({ ...f, width: largest > 0 ? (f.value / largest) * 100 : 0 }));
}

/** Round axis ticks from 0 that cover `max` in about `count` steps of 1, 2, 2.5 or 5 × 10ⁿ. */
export function niceTicks(max: number, count: number): number[] {
  if (max <= 0) return [0, 1];
  const raw = max / count;
  const power = 10 ** Math.floor(Math.log10(raw));
  const f = raw / power;
  let step = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * power;
  if (step < 1 && Number.isInteger(max)) step = 1;
  const top = Math.ceil(max / step) * step;
  return Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step);
}
