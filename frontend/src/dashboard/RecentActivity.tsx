// The 10 newest activities of any kind, automatic ones included (6.4).
import { Link } from "react-router";
import type { Dashboard } from "../api/types";
import { TYPE_ICON, TYPE_NAME } from "../components/Timeline";
import { formatDateTime, relativeTime } from "../lib/format";
import { recordPath } from "./FollowUps";

export function RecentActivity({ items }: { items: Dashboard["recent"] }) {
  return (
    <section className="panel span-6" aria-labelledby="recent-activity">
      <div className="panel-head">
        <h2 id="recent-activity">Recent activity</h2>
      </div>
      {items.length === 0 ? (
        <p className="panel-empty">Nothing logged yet.</p>
      ) : (
        <ul>
          {items.map((a) => {
            const Icon = TYPE_ICON[a.type];
            return (
              <li key={a.id} className={`act${a.automatic ? " is-auto" : ""}`}>
                <span className="act-icon" title={TYPE_NAME[a.type]}>
                  <Icon className="icon" aria-hidden />
                  <span className="visually-hidden">{TYPE_NAME[a.type]}</span>
                </span>
                <div className="act-body">
                  <p className="act-text">{a.description}</p>
                  <p className="act-meta">
                    <Link to={recordPath(a.record)}>{a.record.name}</Link>
                    <time dateTime={a.occurred_at} title={formatDateTime(a.occurred_at)}>
                      {relativeTime(a.occurred_at)}
                    </time>
                    {a.automatic && <span className="auto-label">Automatic</span>}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
