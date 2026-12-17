import { useState } from "react";
import type { Stage } from "../api/types";
import { usePipeline } from "../api/queries";
import { Dialog } from "../components/Dialog";
import { useTitle } from "../components/PageHead";
import { DealForm } from "../forms/DealForm";
import { STAGE } from "../lib/stages";
import { Board } from "../pipeline/Board";

export function PipelinePage() {
  useTitle("Pipeline");
  const pipeline = usePipeline();
  // null: closed; "any": the head's Add deal; a stage: that column's Add deal.
  const [adding, setAdding] = useState<Stage | "any" | null>(null);
  const stage = adding && adding !== "any" ? adding : undefined;

  return (
    <div className="pipe">
      {pipeline.data ? (
        <Board pipeline={pipeline.data} onAdd={(s) => setAdding(s ?? "any")} />
      ) : (
        <>
          <div className="pipe-head">
            <h1>Pipeline</h1>
          </div>
          <p className="loading">Loading…</p>
        </>
      )}
      <Dialog
        open={adding !== null}
        onOpenChange={(open) => !open && setAdding(null)}
        title={stage ? `Add deal to ${STAGE[stage].name}` : "Add deal"}
      >
        <DealForm
          key={adding ?? ""}
          start={stage ? { stage } : undefined}
          today={pipeline.data?.today}
          onSaved={() => setAdding(null)}
        />
      </Dialog>
    </div>
  );
}
