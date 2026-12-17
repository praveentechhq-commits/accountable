// Timeline entries (6.9). Manual ones have Edit, Delete and Done; automatic ones have the
// "Automatic" label instead (R10).
import { ArrowRightLeft, FileText, Mail, Pencil, Phone, Trash2, UserCheck } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import type { ActivityType, TimelineEntry } from "../api/types";
import { useDelete, useSaveActivity, useToday } from "../api/queries";
import { ActivityForm } from "../forms/ActivityForm";
import { formatDate, formatDateTime } from "../lib/format";
import { DueBadge } from "./Badges";
import { ConfirmDelete } from "./DeleteDialog";
import { Dialog } from "./Dialog";
import { useNotify } from "./Toasts";

export const TYPE_ICON: Record<ActivityType, LucideIcon> = {
  note: FileText,
  call: Phone,
  email: Mail,
  stage_change: ArrowRightLeft,
  status_change: UserCheck,
};
export const TYPE_NAME: Record<ActivityType, string> = {
  note: "Note",
  call: "Call",
  email: "Email",
  stage_change: "Stage change",
  status_change: "Status change",
};

export function Timeline({
  entries,
  target,
  showDeal,
}: {
  entries: TimelineEntry[];
  target: { contact_id: number } | { deal_id: number };
  /** On a contact's timeline, label each deal entry with the deal. */
  showDeal?: boolean;
}) {
  const [editing, setEditing] = useState<TimelineEntry | null>(null);
  const [deleting, setDeleting] = useState<TimelineEntry | null>(null);
  const save = useSaveActivity();
  const remove = useDelete("activities");
  const notify = useNotify();
  const today = useToday();

  if (entries.length === 0) {
    return <p className="panel-empty">Nothing logged yet.</p>;
  }

  return (
    <>
      <ol className="timeline">
        {entries.map((entry) => {
          const Icon = TYPE_ICON[entry.type];
          return (
            <li key={entry.id} className={`tl${entry.automatic ? " is-auto" : ""}`}>
              <span className="tl-icon" title={TYPE_NAME[entry.type]}>
                <Icon className="icon" aria-hidden />
                <span className="visually-hidden">{TYPE_NAME[entry.type]}</span>
              </span>
              <div className="tl-body">
                <p className="tl-text">{entry.description}</p>
                <p className="tl-meta">
                  <time dateTime={entry.occurred_at}>{formatDateTime(entry.occurred_at)}</time>
                  {showDeal && entry.deal && (
                    <span>
                      on <Link to={`/deals/${entry.deal.id}`}>{entry.deal.name}</Link>
                    </span>
                  )}
                  {entry.automatic && <span className="auto-label">Automatic</span>}
                </p>
                {entry.follow_up_date && (
                  <div className="tl-follow">
                    <span className="muted">Follow up</span>
                    {entry.done ? (
                      <span className="due--soon">Done</span>
                    ) : today ? (
                      <DueBadge date={entry.follow_up_date} today={today} />
                    ) : (
                      <span className="due">{formatDate(entry.follow_up_date)}</span>
                    )}
                    <label>
                      <input
                        type="checkbox"
                        className="check"
                        checked={entry.done}
                        onChange={(event) =>
                          save.mutate(
                            { id: entry.id, body: { done: event.target.checked } },
                            { onSuccess: (a) => notify(a.done ? "Follow-up done" : "Follow-up reopened") },
                          )
                        }
                      />
                      Done
                    </label>
                  </div>
                )}
              </div>
              {!entry.automatic && (
                <div className="tl-actions">
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label={`Edit "${entry.description}"`}
                    onClick={() => setEditing(entry)}
                  >
                    <Pencil className="icon" aria-hidden />
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label={`Delete "${entry.description}"`}
                    onClick={() => setDeleting(entry)}
                  >
                    <Trash2 className="icon" aria-hidden />
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ol>
      <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)} title="Edit activity">
        {editing && <ActivityForm target={target} activity={editing} onSaved={() => setEditing(null)} />}
      </Dialog>
      <ConfirmDelete
        open={deleting !== null}
        title="Delete this activity?"
        busy={remove.isPending}
        onCancel={() => setDeleting(null)}
        onConfirm={() =>
          deleting &&
          remove.mutate(deleting.id, {
            onSuccess: () => {
              notify("Activity deleted");
              setDeleting(null);
            },
          })
        }
      />
    </>
  );
}
