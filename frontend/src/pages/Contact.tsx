import { NotebookPen, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { NotFoundError } from "../api/client";
import { useContact } from "../api/queries";
import { StatusBadge } from "../components/Badges";
import { DeleteDialog } from "../components/DeleteDialog";
import { Dialog } from "../components/Dialog";
import { PageHead } from "../components/PageHead";
import { DealsTable, parseId } from "../components/RecordParts";
import { Timeline } from "../components/Timeline";
import { ActivityForm } from "../forms/ActivityForm";
import { ContactForm } from "../forms/ContactForm";
import { DealForm } from "../forms/DealForm";
import { NotFoundPage } from "./NotFound";

type Open = "edit" | "delete" | "log" | "deal" | null;

export function ContactPage() {
  const id = parseId(useParams().id);
  return id === null ? <NotFoundPage what="contact" /> : <ContactView id={id} />;
}

function ContactView({ id }: { id: number }) {
  const contact = useContact(id);
  const navigate = useNavigate();
  const [open, setOpen] = useState<Open>(null);
  const close = () => setOpen(null);

  if (contact.error instanceof NotFoundError) return <NotFoundPage what="contact" />;
  if (!contact.data) return <p className="loading">Loading…</p>;
  const c = contact.data;
  const ref = { id: c.id, name: c.name };

  return (
    <>
      <PageHead
        title={c.name}
        before={
          <p className="breadcrumb">
            <Link to="/contacts">Contacts</Link>
          </p>
        }
        actions={
          <>
            <button type="button" className="btn btn-primary" onClick={() => setOpen("log")}>
              <NotebookPen className="icon" aria-hidden />
              Log activity
            </button>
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
      >
        <StatusBadge status={c.status} />
      </PageHead>
      <section className="panel" aria-label="Details">
        <dl className="facts">
          <div className="fact">
            <dt>Organization</dt>
            <dd>
              <Link to={`/organizations/${c.organization.id}`}>{c.organization.name}</Link>
            </dd>
          </div>
          <div className="fact">
            <dt>Job title</dt>
            <dd>{c.job_title ?? <span className="muted">Not set</span>}</dd>
          </div>
          <div className="fact">
            <dt>Email</dt>
            <dd>{c.email ? <a href={`mailto:${c.email}`}>{c.email}</a> : <span className="muted">Not set</span>}</dd>
          </div>
          <div className="fact">
            <dt>Phone</dt>
            <dd>{c.phone ? <a href={`tel:${c.phone}`}>{c.phone}</a> : <span className="muted">Not set</span>}</dd>
          </div>
        </dl>
      </section>
      <div className="grid" style={{ marginTop: 20 }}>
        <section className="panel span-5" aria-labelledby="contact-deals" style={{ alignSelf: "start" }}>
          <div className="panel-head">
            <div>
              <h2 id="contact-deals">Deals</h2>
              <p className="panel-sub">Where {c.name} is the main contact</p>
            </div>
            <button type="button" className="btn btn-secondary btn-small" onClick={() => setOpen("deal")}>
              <Plus className="icon" aria-hidden />
              Add deal
            </button>
          </div>
          <DealsTable deals={c.deals} caption={`Deals where ${c.name} is the main contact`} />
        </section>
        <section className="panel span-7" aria-labelledby="contact-timeline">
          <div className="panel-head">
            <div>
              <h2 id="contact-timeline">Timeline</h2>
              <p className="panel-sub">Newest first, including what was logged on their deals</p>
            </div>
          </div>
          <Timeline entries={c.timeline} target={{ contact_id: c.id }} showDeal />
        </section>
      </div>

      <Dialog open={open === "edit"} onOpenChange={(v) => !v && close()} title="Edit contact">
        <ContactForm contact={c} onSaved={close} />
      </Dialog>
      <Dialog open={open === "log"} onOpenChange={(v) => !v && close()} title={`Log activity for ${c.name}`}>
        <ActivityForm target={{ contact_id: c.id }} onSaved={close} />
      </Dialog>
      <Dialog open={open === "deal"} onOpenChange={(v) => !v && close()} title="Add deal">
        <DealForm start={{ organization: c.organization, contact: ref }} onSaved={close} />
      </Dialog>
      <DeleteDialog kind="contacts" target={open === "delete" ? ref : null} onClose={close} onDeleted={() => navigate("/contacts")} />
    </>
  );
}
