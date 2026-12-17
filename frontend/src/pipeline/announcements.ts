// What a screen reader hears while a card moves (spec 6.8).
import { STAGE } from "../lib/stages";
import type { Stage } from "../api/types";

type Spot = { name: string; stage: Stage; index: number; size: number };
const where = (s: Spot) => `${STAGE[s.stage].name}, position ${s.index + 1} of ${s.size}`;

export const announce = {
  pickedUp: (s: Spot) =>
    `Picked up ${s.name} in ${where(s)}. Use the arrow keys to move it, Space to drop it, Escape to cancel.`,
  moved: (s: Spot) => `${s.name} moved to ${where(s)}.`,
  dropped: (s: Spot) => `${s.name} dropped in ${where(s)}.`,
  cancelled: (s: Spot) => `Move cancelled. ${s.name} is back in ${where(s)}.`,
  movedTo: (name: string, stage: Stage) => `${name} moved to ${STAGE[stage].name}.`,
};

export const INSTRUCTIONS =
  "Press Space to pick up a card, the arrow keys to move it, and Space again to drop it. Escape cancels. Enter opens the deal.";
