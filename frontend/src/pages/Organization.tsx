import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { NotFoundError } from "../api/client";
import { useOrganization } from "../api/queries";
import { StatusBadge } from "../components/Badges";
import { DeleteDialog } from "../components/DeleteDialog";
import { Dialog } from "../components/Dialog";
import { PageHead } from "../components/PageHead";
import { DealsTable, parseId } from "../components/RecordParts";
import { ContactForm } from "../forms/ContactForm";
import { DealForm } from "../forms/DealForm";
import { OrganizationForm } from "../forms/OrganizationForm";
import { NotFoundPage } from "./NotFound";
import { websiteHref } from "./Organizations";

type Open = "edit" | "delete" | "contact" | "deal" | null;

export function OrganizationPage() {
  const id = parseId(useParams().id);
  return id === null ? <NotFoundPage what="organization" /> : <OrganizationView id={id} />;
}

function OrganizationView({ id }: { id: number }) {
  const org = useOrganization(id);
  const navigate = useNavigate();
  const [open, setOpen] = useState<Open>(null);
  const close = () => setOpen(null);

  if (org.error instanceof NotFoundError) return <NotFoundPage what="organization" />;
  if (!org.data) return <p className="loading">Loading…</p>;
  const o = org.data;
  const ref = { id: o.id, name: o.name };

  return (
    <>
      <PageHead
        title={o.name}
        before={
          <p className="breadcrumb">
            <Link to="/organizations">Organizations</Link>
          </p>
        }
        actions={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setOpen("edit")}>
              <Pencil className="icon" aria-hidden />
              Edit
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => setOpen("delete")}>
              <Trash2 className="icon" aria-hidden />
              Delete
            </button>
          </>
        }
      />
      <section className="panel" aria-label="Details">
        <dl className="facts">
          <div className="fact">
            <dt>Industry</dt>
            <dd>{o.industry ?? <span className="muted">Not set</span>}</dd>
          </div>
          <div className="fact">
            <dt>Website</dt>
            <dd>
              {o.website ? (
                <a href={websiteHref(o.website)} target="_blank" rel="noopener noreferrer">
                  {o.website}
                </a>
              ) : (
                <span className="muted">Not set</span>
              )}
            </dd>
          </div>
          <div className="fact">
            <dt>Contacts</dt>
            <dd className="num">{o.contacts.length}</dd>
          </div>
          <div className="fact">
            <dt>Deals</dt>
            <dd className="num">{o.deals.length}</dd>
          </div>
          <div className="fact fact-wide">
            <dt>Notes</dt>
            <dd className="notes">{o.notes ?? <span className="muted">No notes</span>}</dd>
          </div>
        </dl>
      </section>
      <div className="grid" style={{ marginTop: 20 }}>
        <section className="panel span-5" aria-labelledby="org-contacts">
          <div className="panel-head">
            <h2 id="org-contacts">Contacts</h2>
            <button type="button" className="btn btn-primary btn-small" onClick={() => setOpen("contact")}>
              <Plus className="icon" aria-hidden />
              Add contact
            </button>
          </div>
          {o.contacts.length === 0 ? (
            <p className="panel-empty">No contacts yet.</p>
          ) : (
            <table className="data-table">
              <caption className="visually-hidden">Contacts at {o.name}</caption>
              <thead>
                <tr>
                  <th scope="col">Name</th>
                  <th scope="col">Job title</th>
                  <th scope="col">Status</th>
                </tr>
              </thead>
              <tbody>
                {o.contacts.map((c) => (
                  <tr key={c.id}>
                    <td className="cell-name">
                      <Link to={`/contacts/${c.id}`}>{c.name}</Link>
                    </td>
                    <td>{c.job_title}</td>
                    <td>
                      <StatusBadge status={c.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
        <section className="panel span-7" aria-labelledby="org-deals">
          <div className="panel-head">
            <h2 id="org-deals">Deals</h2>
            <button type="button" className="btn btn-secondary btn-small" onClick={() => setOpen("deal")}>
              <Plus className="icon" aria-hidden />
              Add deal
            </button>
          </div>
          <DealsTable deals={o.deals} caption={`Deals with ${o.name}`} />
        </section>
      </div>

      <Dialog open={open === "edit"} onOpenChange={(v) => !v && close()} title="Edit organization">
        <OrganizationForm organization={o} onSaved={close} />
      </Dialog>
      <Dialog open={open === "contact"} onOpenChange={(v) => !v && close()} title="Add contact">
        <ContactForm organization={ref} onSaved={close} />
      </Dialog>
      <Dialog open={open === "deal"} onOpenChange={(v) => !v && close()} title="Add deal">
        <DealForm start={{ organization: ref }} onSaved={close} />
      </Dialog>
      <DeleteDialog
        kind="organizations"
        target={open === "delete" ? ref : null}
        onClose={close}
        onDeleted={() => navigate("/organizations")}
      />
    </>
  );
}
