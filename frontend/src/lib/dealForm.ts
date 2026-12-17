// What the deal form does when the stage changes (R5, R6), as pure functions.
import type { Stage } from "../api/types";
import { STAGE, isOpen } from "./stages";

export type StageFields = { stage: Stage; probability: string; close_date: string };

/** A new stage fills in its probability. Won and Lost fill in today's date (again, when going
 * from one to the other). Reopening keeps the date. */
export function applyStageChange(fields: StageFields, stage: Stage, today: string): StageFields {
  if (stage === fields.stage) return fields;
  return {
    stage,
    probability: String(STAGE[stage].probability),
    close_date: isOpen(stage) ? fields.close_date : today,
  };
}

/** Won is always 100% and Lost always 0%: the field is locked while a deal is closed. */
export function probabilityLocked(stage: Stage): boolean {
  return !isOpen(stage);
}
