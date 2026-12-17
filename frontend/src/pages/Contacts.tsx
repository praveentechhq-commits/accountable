import { createColumnHelper } from "@tanstack/react-table";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router";
import type { ContactRow, Status } from "../api/types";
import { useContact, useContacts } from "../api/queries";
import { StatusBadge } from "../components/Badges";
import { DataTable } from "../components/DataTable";
import type { Features } from "../components/DataTable";
import { DeleteDialog } from "../components/DeleteDialog";
import { Dialog } from "../components/Dialog";
import { PageHead } from "../components/PageHead";
import { Pagination } from "../components/Pagination";
import { SearchBox } from "../components/SearchBox";
import { ContactForm } from "../forms/ContactForm";
import { STATUSES } from "../lib/stages";
import { listParams, useTableState } from "../lib/tableState";

const helper = createColumnHelper<Features, ContactRow>();
const FILTERS: { key: "" | Status; label: string }[] = [
  { key: "", label: "All" },
  ...STATUSES.map((s) => ({ key: s.key, label: s.plural })),
];

function EditContact({ id, onClose }: { id: number; onClose: () => void }) {
  const contact = useContact(id);
  return contact.data ? <ContactForm contact={contact.data} onSaved={onClose} /> : <p className="muted">Loading…</p>;
}

export function ContactsPage() {
  const [state, update] = useTableState();
  const status = (STATUSES.some((s) => s.key === state.status) ? state.status : "") as "" | Status;
  const list = useContacts({ ...listParams(state), status: status || undefined });
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<number | null>(null);
  const [deleting, setDeleting] = useState<ContactRow | null>(null);

  const columns = useMemo(
    () => [
      helper.accessor("name", {
        header: "Name",
        cell: (info) => <Link to={`/contacts/${info.row.original.id}`}>{info.getValue()}</Link>,
      }),
      helper.accessor((row) => row.organization.name, {
        id: "organization",
        header: "Organization",
        cell: (info) => (
          <Link to={`/organizations/${info.row.original.organization.id}`}>{info.getValue()}</Link>
        ),
      }),
      helper.accessor("job_title", { header: "Job title", cell: (info) => info.getValue() ?? "" }),
      helper.accessor("email", {
        header: "Email",
        cell: (info) => {
          const email = info.getValue();
          return email ? <a href={`mailto:${email}`}>{email}</a> : null;
        },
      }),
      helper.accessor("phone", { header: "Phone", cell: (info) => info.getValue() ?? "" }),
      helper.accessor("status", { header: "Status", cell: (info) => <StatusBadge status={info.getValue()} /> }),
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
        title="Contacts"
        actions={
          <button type="button" className="btn btn-primary" onClick={() => setAdding(true)}>
            <Plus className="icon" aria-hidden />
            Add contact
          </button>
        }
      />
      <section className="panel">
        <div className="table-tools">
          <SearchBox label="Search contacts" value={state.q} onChange={(q) => update({ q })} />
          <div className="filters" role="group" aria-label="Filter by status">
            {FILTERS.map((f) => (
              <button
                key={f.key || "all"}
                type="button"
                className="filter"
                aria-pressed={status === f.key}
                onClick={() => update({ status: f.key })}
              >
                {f.label}
                <span className="count">{list.data?.counts[f.key || "all"] ?? "–"}</span>
              </button>
            ))}
          </div>
        </div>
        <DataTable
          caption="Contacts"
          columns={columns}
          rows={list.data?.items ?? []}
          loading={list.isPending}
          sort={state.sort}
          order={state.order}
          onSort={(sort, order) => update({ sort, order })}
          noun={status ? STATUSES.find((s) => s.key === status)!.plural.toLowerCase() : "contacts"}
          search={state.q}
          onClearSearch={() => update({ q: "" })}
          addLabel="Add contact"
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
      <Dialog open={adding} onOpenChange={setAdding} title="Add contact">
        <ContactForm onSaved={() => setAdding(false)} />
      </Dialog>
      <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)} title="Edit contact">
        {editing !== null && <EditContact id={editing} onClose={() => setEditing(null)} />}
      </Dialog>
      <DeleteDialog kind="contacts" target={deleting} onClose={() => setDeleting(null)} />
    </>
  );
}
