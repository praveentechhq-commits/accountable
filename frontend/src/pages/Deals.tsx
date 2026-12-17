import { createColumnHelper } from "@tanstack/react-table";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router";
import type { DealRow } from "../api/types";
import { useDeal, useDeals } from "../api/queries";
import { LateBadge, StageBadge } from "../components/Badges";
import { DataTable } from "../components/DataTable";
import type { Features } from "../components/DataTable";
import { DeleteDialog } from "../components/DeleteDialog";
import { Dialog } from "../components/Dialog";
import { PageHead } from "../components/PageHead";
import { Pagination } from "../components/Pagination";
import { SearchBox } from "../components/SearchBox";
import { DealForm } from "../forms/DealForm";
import { formatDate, money, percent } from "../lib/format";
import { listParams, useTableState } from "../lib/tableState";

const helper = createColumnHelper<Features, DealRow>();

export function EditDeal({ id, onClose }: { id: number; onClose: () => void }) {
  const deal = useDeal(id);
  return deal.data ? <DealForm deal={deal.data} onSaved={onClose} /> : <p className="muted">Loading…</p>;
}

export function DealsPage() {
  const [state, update] = useTableState();
  const list = useDeals(listParams(state));
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<number | null>(null);
  const [deleting, setDeleting] = useState<DealRow | null>(null);

  const columns = useMemo(
    () => [
      helper.accessor("name", {
        header: "Name",
        cell: (info) => <Link to={`/deals/${info.row.original.id}`}>{info.getValue()}</Link>,
      }),
      helper.accessor((row) => row.organization.name, {
        id: "organization",
        header: "Organization",
        cell: (info) => (
          <Link to={`/organizations/${info.row.original.organization.id}`}>{info.getValue()}</Link>
        ),
      }),
      helper.accessor((row) => row.contact.name, {
        id: "contact",
        header: "Main contact",
        cell: (info) => <Link to={`/contacts/${info.row.original.contact.id}`}>{info.getValue()}</Link>,
      }),
      helper.accessor("stage", { header: "Stage", cell: (info) => <StageBadge stage={info.getValue()} /> }),
      helper.accessor("value", { header: "Value", cell: (info) => money(info.getValue()) }),
      helper.accessor("probability", { header: "Probability", cell: (info) => percent(info.getValue()) }),
      helper.accessor("close_date", {
        header: "Close date",
        cell: (info) => (
          // The Late badge wraps under the date, so the table fits a 1280px window.
          <span style={{ display: "inline-flex", flexWrap: "wrap", gap: "4px 8px", alignItems: "center" }}>
            <span style={{ whiteSpace: "nowrap" }}>{info.getValue() ? formatDate(info.getValue()!) : ""}</span>
            {info.row.original.is_late && <LateBadge />}
          </span>
        ),
      }),
      helper.display({
        id: "actions",
        header: "Actions",
        enableSorting: false,
        cell: (info) => (
          <>
            <button
              type="button"
              className="btn btn-ghost btn-small"
              aria-label={`Edit ${info.row.original.name}`}
              onClick={() => setEditing(info.row.original.id)}
            >
              <Pencil className="icon" aria-hidden />
              Edit
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-small"
              aria-label={`Delete ${info.row.original.name}`}
              onClick={() => setDeleting(info.row.original)}
            >
              <Trash2 className="icon" aria-hidden />
              Delete
            </button>
          </>
        ),
      }),
    ],
    [],
  );

  return (
    <>
      <PageHead
        title="Deals"
        actions={
          <button type="button" className="btn btn-primary" onClick={() => setAdding(true)}>
            <Plus className="icon" aria-hidden />
            Add deal
          </button>
        }
      />
      <section className="panel">
        <div className="table-tools">
          <SearchBox label="Search deals" value={state.q} onChange={(q) => update({ q })} />
        </div>
        <DataTable
          caption="Deals"
          columns={columns}
          rows={list.data?.items ?? []}
          loading={list.isPending}
          sort={state.sort}
          order={state.order}
          onSort={(sort, order) => update({ sort, order })}
          numeric={["value", "probability"]}
          noun="deals"
          search={state.q}
          onClearSearch={() => update({ q: "" })}
          addLabel="Add deal"
          onAdd={() => setAdding(true)}
        />
        {list.data && (
          <Pagination
            page={list.data.page}
            pageSize={list.data.page_size}
            total={list.data.total}
            onPage={(page) => update({ page })}
          />
        )}
      </section>
      <Dialog open={adding} onOpenChange={setAdding} title="Add deal">
        <DealForm onSaved={() => setAdding(false)} />
      </Dialog>
      <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)} title="Edit deal">
        {editing !== null && <EditDeal id={editing} onClose={() => setEditing(null)} />}
      </Dialog>
      <DeleteDialog kind="deals" target={deleting} onClose={() => setDeleting(null)} />
    </>
  );
}
