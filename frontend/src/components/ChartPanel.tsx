// A chart's panel: its title, and a "Show table" switch that swaps the chart for its numbers (6.4).
import { Table2 } from "lucide-react";
import { useId, useState } from "react";
import type { ReactNode } from "react";

export function ChartPanel({
  title,
  sub,
  className,
  table,
  children,
}: {
  title: string;
  sub?: string;
  className?: string;
  table: ReactNode;
  children: ReactNode;
}) {
  const [showTable, setShowTable] = useState(false);
  const id = useId();
  return (
    <section className={`panel chart-panel ${className ?? ""}`} aria-labelledby={id}>
      <div className="panel-head">
        <div>
          <h2 id={id}>{title}</h2>
          {sub && <p className="panel-sub">{sub}</p>}
        </div>
        <button
          type="button"
          className="btn btn-secondary btn-small"
          aria-pressed={showTable}
          onClick={() => setShowTable((v) => !v)}
        >
          <Table2 className="icon" aria-hidden />
          Show table
        </button>
      </div>
      {showTable ? table : children}
    </section>
  );
}

/** The table a chart swaps to: a heading row, then one row per item. */
export function ChartTable({
  caption,
  headings,
  rows,
}: {
  caption: string;
  headings: [string, ...string[]];
  rows: { key: string; cells: [ReactNode, ...ReactNode[]] }[];
}) {
  return (
    <table className="chart-table">
      <caption className="visually-hidden">{caption}</caption>
      <thead>
        <tr>
          {headings.map((h, i) => (
            <th key={h} scope="col" className={i > 0 ? "is-num" : undefined}>
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.key}>
            <th scope="row">{row.cells[0]}</th>
            {row.cells.slice(1).map((cell, i) => (
              <td key={i} className="is-num">
                {cell}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
