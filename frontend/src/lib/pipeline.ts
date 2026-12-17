// The pipeline's pure parts: moving a card in the cached copy, and the totals (spec 6.8).
import type { Card, Pipeline, Stage } from "../api/types";
import { STAGE, isOpen } from "./stages";

export type Columns = Pipeline["stages"];

/** R2: (Σ value × probability + 50) ÷ 100, rounded down. The same formula as rules.py. */
export function expectedRevenue(deals: Pick<Card, "value" | "probability">[]): number {
  const total = deals.reduce((sum, d) => sum + d.value * d.probability, 0);
  return Math.floor((total + 50) / 100);
}

export type ColumnTotals = { count: number; value: number; expected: number | null };

/** A column's count and value; open columns also have their expected revenue. */
export function columnTotals(column: Columns[number]): ColumnTotals {
  return {
    count: column.deals.length,
    value: column.deals.reduce((sum, d) => sum + d.value, 0),
    expected: isOpen(column.stage) ? expectedRevenue(column.deals) : null,
  };
}

/** The open deals' value, number and expected revenue, shown above the board. */
export function boardTotals(columns: Columns): { value: number; count: number; expected: number } {
  const open = columns.filter((c) => isOpen(c.stage)).flatMap((c) => c.deals);
  return {
    value: open.reduce((sum, d) => sum + d.value, 0),
    count: open.length,
    expected: expectedRevenue(open),
  };
}

/** Where a card is: its column's stage, its index and the column's length. */
export function findCard(
  columns: Columns,
  id: number,
): { stage: Stage; index: number; size: number; card: Card } | null {
  for (const column of columns) {
    const index = column.deals.findIndex((d) => d.id === id);
    if (index >= 0) {
      return { stage: column.stage, index, size: column.deals.length, card: column.deals[index] };
    }
  }
  return null;
}

/** Puts this card object at `index` in `stage` (past the end means last). Returns new columns. */
export function placeCard(columns: Columns, card: Card, stage: Stage, index: number): Columns {
  return columns.map((column) => {
    const deals = column.deals.filter((d) => d.id !== card.id);
    if (column.stage === stage) {
      deals.splice(Math.max(0, Math.min(index, deals.length)), 0, card);
    }
    return deals.length === column.deals.length && column.stage !== stage
      ? column
      : { ...column, deals };
  });
}

/**
 * Moves a card the way the server will (R5, R6, R7, R11): a new stage takes its probability, and
 * Won or Lost takes today's date. The columns passed in are left unchanged, so a refused move can
 * be undone.
 */
export function moveCard(columns: Columns, id: number, stage: Stage, index: number, today: string): Columns {
  const found = findCard(columns, id);
  if (!found) return columns;
  let card = found.card;
  if (stage !== found.stage) {
    const closeDate = isOpen(stage) ? card.close_date : today;
    card = {
      ...card,
      stage,
      probability: STAGE[stage].probability,
      close_date: closeDate,
      is_late: isOpen(stage) && closeDate !== null && closeDate < today,
    };
  }
  return placeCard(columns, card, stage, index);
}
