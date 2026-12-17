import { createColumnHelper } from "@tanstack/react-table";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router";
import type { OrganizationRow } from "../api/types";
import { useOrganization, useOrganizations } from "../api/queries";
import { DataTable } from "../components/DataTable";
import type { Features } from "../components/DataTable";
import { DeleteDialog } from "../components/DeleteDialog";
import { Dialog } from "../components/Dialog";
import { PageHead } from "../components/PageHead";
import { Pagination } from "../components/Pagination";
import { SearchBox } from "../components/SearchBox";
import { OrganizationForm } from "../forms/OrganizationForm";
import { money } from "../lib/format";
import { listParams, useTableState } from "../lib/tableState";

const helper = createColumnHelper<Features, OrganizationRow>();

export function websiteHref(website: string): string {
  return /^https?:\/\//i.test(website) ? website : `https://${website}`;
}

function EditOrganization({ id, onClose }: { id: number; onClose: () => void }) {
  const org = useOrganization(id);
  return org.data ? <OrganizationForm organization={org.data} onSaved={onClose} /> : <p className="muted">Loading…</p>;
}

export function OrganizationsPage() {
  const [state, update] = useTableState();
  const list = useOrganizations(listParams(state));
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<number | null>(null);
  const [deleting, setDeleting] = useState<OrganizationRow | null>(null);

  const columns = useMemo(
    () => [
      helper.accessor("name", {
        header: "Name",
        cell: (info) => <Link to={`/organizations/${info.row.original.id}`}>{info.getValue()}</Link>,
      }),
      helper.accessor("industry", { header: "Industry", cell: (info) => info.getValue() ?? "" }),
      helper.accessor("website", {
        header: "Website",
        cell: (info) => {
          const site = info.getValue();
          return site ? (
            <a href={websiteHref(site)} target="_blank" rel="noopener noreferrer">
              {site}
            </a>
          ) : null;
        },
      }),
      helper.accessor("contact_count", { header: "Contacts" }),
      helper.accessor("open_value", { header: "Open deals", cell: (info) => money(info.getValue()) }),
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
        title="Organizations"
        actions={
          <button type="button" className="btn btn-primary" onClick={() => setAdding(true)}>
            <Plus className="icon" aria-hidden />
            Add organization
          </button>
        }
      />
      <section className="panel">
        <div className="table-tools">
          <SearchBox label="Search organizations" value={state.q} onChange={(q) => update({ q })} />
        </div>
        <DataTable
          caption="Organizations"
          columns={columns}
          rows={list.data?.items ?? []}
          loading={list.isPending}
          sort={state.sort}
          order={state.order}
          onSort={(sort, order) => update({ sort, order })}
          numeric={["contact_count", "open_value"]}
          noun="organizations"
          search={state.q}
          onClearSearch={() => update({ q: "" })}
          addLabel="Add organization"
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
      <Dialog open={adding} onOpenChange={setAdding} title="Add organization">
        <OrganizationForm onSaved={() => setAdding(false)} />
      </Dialog>
      <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)} title="Edit organization">
        {editing !== null && <EditOrganization id={editing} onClose={() => setEditing(null)} />}
      </Dialog>
      <DeleteDialog kind="organizations" target={deleting} onClose={() => setDeleting(null)} />
    </>
  );
}
