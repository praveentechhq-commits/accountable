// One stage's column (spec 6.8). The whole column is a drop area, so empty columns take cards too.
import { useDroppable } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { Plus } from "lucide-react";
import { useMemo } from "react";
import type { ReactNode } from "react";
import type { Card, Stage } from "../api/types";
import { shortMoney } from "../lib/format";
import { columnTotals } from "../lib/pipeline";
import { STAGE } from "../lib/stages";

export const columnId = (stage: Stage) => `column:${stage}`;

export function Column({
  stage,
  deals,
  onAdd,
  children,
}: {
  stage: Stage;
  deals: Card[];
  onAdd: (stage: Stage) => void;
  children: ReactNode;
}) {
  const info = STAGE[stage];
  const totals = columnTotals({ stage, deals });
  const { setNodeRef, isOver } = useDroppable({ id: columnId(stage) });
  // A new array here would change the sortable context, and draw every card again.
  const ids = useMemo(() => deals.map((d) => d.id), [deals]);
  const noun = totals.count === 1 ? "deal" : "deals";
  return (
    <section
      ref={setNodeRef}
      className={`col${isOver ? " is-over" : ""}`}
      style={{ background: info.tint }}
      aria-label={`${info.name}, ${totals.count} ${noun}`}
      data-stage={stage}
    >
      <header className="col-head">
        <div className="col-title">
          <span className="dot" style={{ background: info.color }} aria-hidden />
          <h2 className="col-name">{info.name}</h2>
          <span className="col-count">{totals.count}</span>
        </div>
        <p className="col-figs" data-testid="column-value">
          {shortMoney(totals.value)}
        </p>
        <p className="col-exp">
          {totals.expected !== null && (
            <>
              Expected <b data-testid="column-expected">{shortMoney(totals.expected)}</b>
            </>
          )}
        </p>
      </header>
      <div className="col-body">
        <SortableContext items={ids} strategy={verticalListSortingStrategy}>
          {children}
        </SortableContext>
        {deals.length === 0 && <p className="col-empty">No deals</p>}
      </div>
      <button type="button" className="col-add" aria-label={`Add deal to ${info.name}`} onClick={() => onAdd(stage)}>
        <Plus className="icon" aria-hidden />
        Add deal
      </button>
    </section>
  );
}
