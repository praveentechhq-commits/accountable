import { NotebookPen, Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { NotFoundError } from "../api/client";
import { useDeal } from "../api/queries";
import { LateBadge, StageBadge } from "../components/Badges";
import { DeleteDialog } from "../components/DeleteDialog";
import { Dialog } from "../components/Dialog";
import { PageHead } from "../components/PageHead";
import { parseId } from "../components/RecordParts";
import { Timeline } from "../components/Timeline";
import { ActivityForm } from "../forms/ActivityForm";
import { DealForm } from "../forms/DealForm";
import { formatDate, money, percent } from "../lib/format";
import { isOpen } from "../lib/stages";
import { NotFoundPage } from "./NotFound";

type Open = "edit" | "delete" | "log" | null;

export function DealPage() {
  const id = parseId(useParams().id);
  return id === null ? <NotFoundPage what="deal" /> : <DealView id={id} />;
}

function DealView({ id }: { id: number }) {
  const deal = useDeal(id);
  const navigate = useNavigate();
  const [open, setOpen] = useState<Open>(null);
  const close = () => setOpen(null);

  if (deal.error instanceof NotFoundError) return <NotFoundPage what="deal" />;
  if (!deal.data) return <p className="loading">Loading…</p>;
  const d = deal.data;

  return (
    <>
      <PageHead
        title={d.name}
        before={
          <p className="breadcrumb">
            <Link to="/deals">Deals</Link>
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
        <StageBadge stage={d.stage} />
        {d.is_late && <LateBadge />}
      </PageHead>
      <section className="panel" aria-label="Details">
        <dl className="facts">
          <div className="fact">
            <dt>Value</dt>
            <dd className="num">{money(d.value)}</dd>
          </div>
          <div className="fact">
            <dt>Probability</dt>
            <dd className="num">{percent(d.probability)}</dd>
          </div>
          <div className="fact">
            <dt>Expected revenue</dt>
            <dd className="num">{money(d.expected_revenue)}</dd>
          </div>
          <div className="fact">
            <dt>{isOpen(d.stage) ? "Expected close date" : "Close date"}</dt>
            <dd style={{ display: "flex", gap: 8, alignItems: "center" }}>
              {d.close_date ? formatDate(d.close_date) : <span className="muted">Not set</span>}
              {d.is_late && <LateBadge />}
            </dd>
          </div>
          <div className="fact">
            <dt>Organization</dt>
            <dd>
              <Link to={`/organizations/${d.organization.id}`}>{d.organization.name}</Link>
            </dd>
          </div>
          <div className="fact">
            <dt>Main contact</dt>
            <dd>
              <Link to={`/contacts/${d.contact.id}`}>{d.contact.name}</Link>
            </dd>
          </div>
        </dl>
      </section>
      <section className="panel" aria-labelledby="deal-timeline">
        <div className="panel-head">
          <div>
            <h2 id="deal-timeline">Timeline</h2>
            <p className="panel-sub">Newest first</p>
          </div>
        </div>
        <Timeline entries={d.timeline} target={{ deal_id: d.id }} />
      </section>

      <Dialog open={open === "edit"} onOpenChange={(v) => !v && close()} title="Edit deal">
        <DealForm deal={d} onSaved={close} />
      </Dialog>
      <Dialog open={open === "log"} onOpenChange={(v) => !v && close()} title={`Log activity for ${d.name}`}>
        <ActivityForm target={{ deal_id: d.id }} onSaved={close} />
      </Dialog>
      <DeleteDialog
        kind="deals"
        target={open === "delete" ? { id: d.id, name: d.name } : null}
        onClose={close}
        onDeleted={() => navigate("/deals")}
      />
    </>
  );
}
