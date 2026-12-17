// The four headline figures (6.4).
import type { Dashboard } from "../api/types";
import { money } from "../lib/format";

const n = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

export function Tiles({ tiles, today }: { tiles: Dashboard["tiles"]; today: string }) {
  const month = new Date(`${today}T12:00:00`).toLocaleString("en-US", { month: "long" });
  const items: { label: string; value: React.ReactNode; sub: string; id: string }[] = [
    { id: "open", label: "Open pipeline", value: money(tiles.open_value), sub: n(tiles.open_count, "open deal", "open deals") },
    {
      id: "expected",
      label: "Expected revenue",
      value: money(tiles.expected_revenue),
      sub: "Each open deal’s value × its probability",
    },
    {
      id: "won",
      label: "Won this month",
      value: money(tiles.won_month_value),
      sub: `${n(tiles.won_month_count, "deal", "deals")} won in ${month}`,
    },
    {
      id: "follow-ups",
      label: "Follow-ups",
      value: (
        <>
          {tiles.overdue_count}
          <small>overdue</small>
        </>
      ),
      sub: `${tiles.due_soon_count} due in the next 7 days`,
    },
  ];
  return (
    <>
      {items.map((item) => (
        <article key={item.id} className="panel tile span-3" aria-labelledby={`tile-${item.id}`} data-testid={`tile-${item.id}`}>
          <h2 id={`tile-${item.id}`} className="tile-label">
            {item.label}
          </h2>
          <p className="tile-value">{item.value}</p>
          <p className="tile-sub">{item.sub}</p>
        </article>
      ))}
    </>
  );
}
