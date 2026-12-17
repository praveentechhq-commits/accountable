// Small parts the record pages share.
import { Link } from "react-router";
import type { DealSummary } from "../api/types";
import { formatDate, money } from "../lib/format";
import { LateBadge, StageBadge } from "./Badges";

/** A record id from the address, or null when it isn't a whole number. */
export function parseId(raw: string | undefined): number | null {
  return raw && /^\d+$/.test(raw) ? Number(raw) : null;
}

export function DealsTable({ deals, caption }: { deals: DealSummary[]; caption: string }) {
  if (deals.length === 0) return <p className="panel-empty">No deals yet.</p>;
  return (
    <table className="data-table">
      <caption className="visually-hidden">{caption}</caption>
      <thead>
        <tr>
          <th scope="col">Name</th>
          <th scope="col">Stage</th>
          <th scope="col" className="is-num">
            Value
          </th>
          <th scope="col">Close date</th>
        </tr>
      </thead>
      <tbody>
        {deals.map((deal) => (
          <tr key={deal.id}>
            <td className="cell-name">
              <Link to={`/deals/${deal.id}`}>{deal.name}</Link>
            </td>
            <td>
              <StageBadge stage={deal.stage} />
            </td>
            <td className="is-num">{money(deal.value)}</td>
            <td>
              <span style={{ display: "inline-flex", gap: 8, alignItems: "center" }}>
                {deal.close_date ? formatDate(deal.close_date) : <span className="muted">Not set</span>}
                {deal.is_late && <LateBadge />}
              </span>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
