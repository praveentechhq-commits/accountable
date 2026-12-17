// Stage, status, Late and due badges. Each shows its name or a word, never color alone (7.3).
import { Clock } from "lucide-react";
import type { Stage, Status } from "../api/types";
import { dueLabel } from "../lib/format";
import { STAGE, STATUS } from "../lib/stages";

export function StageBadge({ stage }: { stage: Stage }) {
  const info = STAGE[stage];
  return (
    <span className="chip" style={{ background: info.tint }}>
      <span className="dot" style={{ background: info.color }} aria-hidden />
      {info.name}
    </span>
  );
}

export function StatusBadge({ status }: { status: Status }) {
  const info = STATUS[status];
  return (
    <span className="chip" style={{ background: info.tint }}>
      <span className="dot" style={{ background: info.color }} aria-hidden />
      {info.name}
    </span>
  );
}

export function LateBadge() {
  return (
    <span className="badge-late">
      <Clock className="icon" aria-hidden />
      Late
    </span>
  );
}

/** `today` must be the server's (the dashboard's or useToday's), so the server's date alone
 * decides whether it's overdue. */
export function DueBadge({ date, today }: { date: string; today: string }) {
  const due = dueLabel(date, today);
  return (
    <span className={`due due--${due.kind}`}>
      {due.kind === "overdue" && <Clock className="icon" aria-hidden />}
      {due.text}
    </span>
  );
}
