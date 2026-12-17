// Moving a picked-up card with the arrow keys (spec 6.8). It moves by position in the data, not by
// guessing from the layout, so columns that scroll don't confuse it.
import type { Stage } from "../api/types";
import { findCard } from "../lib/pipeline";
import type { Columns } from "../lib/pipeline";

export type Target = { stage: Stage; index: number };

/** Where an arrow key sends the card, or null when it can't go further that way. */
export function keyboardTarget(columns: Columns, id: number, key: string): Target | null {
  const found = findCard(columns, id);
  if (!found) return null;
  const col = columns.findIndex((c) => c.stage === found.stage);
  switch (key) {
    case "ArrowUp":
      return found.index > 0 ? { stage: found.stage, index: found.index - 1 } : null;
    case "ArrowDown":
      return found.index < found.size - 1 ? { stage: found.stage, index: found.index + 1 } : null;
    case "ArrowLeft":
    case "ArrowRight": {
      const next = columns[col + (key === "ArrowLeft" ? -1 : 1)];
      if (!next) return null;
      return { stage: next.stage, index: Math.min(found.index, next.deals.length) };
    }
    default:
      return null;
  }
}
