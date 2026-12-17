// The shared table (6.2): TanStack Table for structure, with the server sorting and paging.
import { rowSortingFeature, tableFeatures, useTable } from "@tanstack/react-table";
import type { ColumnDef, RowData, SortingState } from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ArrowUpDown, Plus } from "lucide-react";
import { useMemo } from "react";
import type { Order } from "../lib/tableState";

export const tableFeaturesConfig = tableFeatures({ rowSortingFeature });
export type Features = typeof tableFeaturesConfig;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Column<T extends RowData> = ColumnDef<Features, T, any>;

type Props<T extends RowData & { id: number }> = {
  caption: string;
  columns: Column<T>[];
  rows: T[];
  sort: string;
  order: Order;
  onSort: (sort: string, order: Order) => void;
  /** Column ids shown right-aligned in JetBrains Mono. */
  numeric?: string[];
  /** "contacts", for "No contacts match …" */
  noun: string;
  search: string;
  onClearSearch: () => void;
  addLabel?: string;
  onAdd?: () => void;
  loading?: boolean;
};

export function DataTable<T extends RowData & { id: number }>({
  caption,
  columns,
  rows,
  sort,
  order,
  onSort,
  numeric = [],
  noun,
  search,
  onClearSearch,
  addLabel,
  onAdd,
  loading,
}: Props<T>) {
  const sorting: SortingState = useMemo(() => [{ id: sort, desc: order === "desc" }], [sort, order]);
  const table = useTable({
    features: tableFeaturesConfig,
    columns,
    data: rows,
    state: { sorting },
    manualSorting: true,
    enableSortingRemoval: false,
    sortDescFirst: false,
    enableMultiSort: false,
    getRowId: (row: T) => String(row.id),
    onSortingChange: (updater) => {
      const next = typeof updater === "function" ? updater(sorting) : updater;
      const first = next[0];
      if (first) onSort(first.id, first.desc ? "desc" : "asc");
    },
  });

  const empty = !loading && rows.length === 0;

  return (
    <div className="table-wrap">
      <table className="data-table">
        <caption className="visually-hidden">{caption}</caption>
        <thead>
          {table.getHeaderGroups().map((group) => (
            <tr key={group.id}>
              {group.headers.map((header) => {
                const column = header.column;
                const isNum = numeric.includes(column.id);
                const sorted = column.getCanSort() ? column.getIsSorted() : false;
                return (
                  <th
                    key={header.id}
                    scope="col"
                    className={isNum ? "is-num" : column.id === "actions" ? "cell-actions" : undefined}
                    aria-sort={sorted === "asc" ? "ascending" : sorted === "desc" ? "descending" : undefined}
                  >
                    {header.isPlaceholder ? null : column.getCanSort() ? (
                      <button
                        type="button"
                        className="sort-btn"
                        onClick={column.getToggleSortingHandler()}
                      >
                        <table.FlexRender header={header} />
                        {sorted === "asc" ? (
                          <ArrowUp className="icon" aria-hidden />
                        ) : sorted === "desc" ? (
                          <ArrowDown className="icon" aria-hidden />
                        ) : (
                          <ArrowUpDown className="icon" aria-hidden style={{ opacity: 0.45 }} />
                        )}
                      </button>
                    ) : column.id === "actions" ? (
                      <span className="visually-hidden">
                        <table.FlexRender header={header} />
                      </span>
                    ) : (
                      <table.FlexRender header={header} />
                    )}
                  </th>
                );
              })}
            </tr>
          ))}
        </thead>
        <tbody>
          {table.getRowModel().rows.map((row) => (
            <tr key={row.id}>
              {row.getAllCells().map((cell) => {
                const id = cell.column.id;
                const className = numeric.includes(id)
                  ? "is-num"
                  : id === "actions"
                    ? "cell-actions"
                    : id === "name"
                      ? "cell-name"
                      : undefined;
                return (
                  <td key={cell.id} className={className}>
                    <table.FlexRender cell={cell} />
                  </td>
                );
              })}
            </tr>
          ))}
          {empty && (
            <tr>
              <td colSpan={columns.length} className="table-empty">
                {search ? (
                  <>
                    <p>
                      No {noun} match "{search}".
                    </p>
                    <button type="button" className="btn btn-secondary" onClick={onClearSearch}>
                      Clear search
                    </button>
                  </>
                ) : (
                  <>
                    <p>There are no {noun} yet.</p>
                    {onAdd && (
                      <button type="button" className="btn btn-primary" onClick={onAdd}>
                        <Plus className="icon" aria-hidden />
                        {addLabel}
                      </button>
                    )}
                  </>
                )}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
