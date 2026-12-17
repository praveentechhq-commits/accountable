// A table's search, sort, order, page and status live in the address (spec section 1),
// so a refresh or the Back button returns to the same view.
import { useCallback, useMemo } from "react";
import { useSearchParams } from "react-router";

export type Order = "asc" | "desc";
export type TableState = { q: string; sort: string; order: Order; page: number; status: string };

export const DEFAULTS: TableState = { q: "", sort: "name", order: "asc", page: 1, status: "" };

export function readTableState(params: URLSearchParams): TableState {
  const page = Number.parseInt(params.get("page") ?? "", 10);
  return {
    q: params.get("q") ?? "",
    sort: params.get("sort") || DEFAULTS.sort,
    order: params.get("order") === "desc" ? "desc" : "asc",
    page: Number.isFinite(page) && page > 0 ? page : 1,
    status: params.get("status") ?? "",
  };
}

/** The address for a change. Anything other than the page going to a new value starts again
 * at page 1, so a new search always shows its first page. Defaults are left out. */
export function writeTableState(
  params: URLSearchParams,
  change: Partial<TableState>,
): URLSearchParams {
  const current = readTableState(params);
  const next: TableState = { ...current, ...change };
  const resetsPage = (["q", "sort", "order", "status"] as const).some(
    (key) => key in change && change[key] !== current[key],
  );
  if (resetsPage && !("page" in change)) next.page = 1;

  const out = new URLSearchParams(params);
  for (const key of Object.keys(DEFAULTS) as (keyof TableState)[]) {
    const value = next[key];
    if (value === DEFAULTS[key] || value === "") out.delete(key);
    else out.set(key, String(value));
  }
  return out;
}

/** Clicking a heading: the same column flips its order, a new one starts A to Z. */
export function nextSort(state: TableState, key: string): Pick<TableState, "sort" | "order"> {
  if (state.sort === key) return { sort: key, order: state.order === "asc" ? "desc" : "asc" };
  return { sort: key, order: "asc" };
}

export function useTableState(): [TableState, (change: Partial<TableState>) => void] {
  const [params, setParams] = useSearchParams();
  const state = useMemo(() => readTableState(params), [params]);
  const update = useCallback(
    (change: Partial<TableState>) =>
      setParams((current) => writeTableState(current, change), { replace: true }),
    [setParams],
  );
  return [state, update];
}

/** The API's list parameters for a table state. */
export function listParams(state: TableState) {
  return {
    q: state.q || undefined,
    sort: state.sort,
    order: state.order,
    page: state.page,
  };
}
