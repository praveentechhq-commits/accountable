// Follow-ups (R13): overdue first, then the next 7 days. Ticking one done takes it off the list.
import { Link } from "react-router";
import type { Dashboard, RecordRef } from "../api/types";
import { useSaveActivity } from "../api/queries";
import { DueBadge } from "../components/Badges";
import { useNotify } from "../components/Toasts";

export const recordPath = (r: RecordRef) => `/${r.kind}s/${r.id}`;

export function FollowUps({ items, today }: { items: Dashboard["follow_ups"]; today: string }) {
  const save = useSaveActivity();
  const notify = useNotify();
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
                disabled={save.isPending && save.variables?.id === f.id}
                onChange={() =>
                  save.mutate({ id: f.id, body: { done: true } }, { onSuccess: () => notify("Follow-up done") })
                }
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
