// Follow-ups (R13): overdue first, then the next 7 days. Ticking one done takes it off the list.
import { useState } from "react";
import { Link } from "react-router";
import type { Dashboard, RecordRef } from "../api/types";
import { useSaveActivity } from "../api/queries";
import { DueBadge } from "../components/Badges";
import { useNotify } from "../components/Toasts";

export const recordPath = (r: RecordRef) => `/${r.kind}s/${r.id}`;

export function FollowUps({ items, today }: { items: Dashboard["follow_ups"]; today: string }) {
  const save = useSaveActivity();
  const notify = useNotify();
  const [ticked, setTicked] = useState<Set<number>>(() => new Set());
  return (
    <section className="panel span-6" aria-labelledby="follow-ups">
      <div className="panel-head">
        <div>
          <h2 id="follow-ups">Follow-ups</h2>
          <p className="panel-sub">Overdue, then the next 7 days</p>
        </div>
      </div>
      {items.length === 0 ? (
        <p className="panel-empty">Nothing is due in the next 7 days.</p>
      ) : (
        <ul>
          {items.map((f) => (
            <li key={f.id} className="fu">
              <input
                type="checkbox"
                className="check"
                aria-label={`Mark done: ${f.description}`}
                // Ticked only while it's being saved: a saved one leaves the list, a refused one
                // is unticked again.
                checked={ticked.has(f.id)}
                // aria-disabled, not disabled: a disabled box loses keyboard focus, which then
                // wouldn't come back if the save fails. Changes are ignored while it saves.
                aria-disabled={ticked.has(f.id) || undefined}
                // mutateAsync, not mutate with callbacks: those run only for the latest call,
                // so a failure would be lost if another box was ticked meanwhile.
                onChange={async () => {
                  if (ticked.has(f.id)) return;
                  setTicked((now) => new Set(now).add(f.id));
                  try {
                    await save.mutateAsync({ id: f.id, body: { done: true } });
                    notify("Follow-up done");
                  } catch (error) {
                    setTicked((now) => {
                      const next = new Set(now);
                      next.delete(f.id);
                      return next;
                    });
                    notify(`That follow-up wasn't marked done: ${(error as Error).message}`, { error: true });
                  }
                }}
              />
              <div className="fu-body">
                <p className="fu-text">{f.description}</p>
                <p className="fu-meta">
                  <Link to={recordPath(f.record)}>{f.record.name}</Link>
                </p>
              </div>
              <DueBadge date={f.follow_up_date} today={today} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
