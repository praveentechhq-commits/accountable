// The pipeline board (spec 6.8): pointer drags with dnd-kit, keyboard moves with keyboard.ts, and
// the "Move to" menu. Each move lands in the cached copy first (useMoveDeal).
import {
  closestCenter,
  DndContext,
  DragOverlay,
  getFirstCollision,
  PointerSensor,
  pointerWithin,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import type {
  CollisionDetection,
  DragEndEvent,
  DragOverEvent,
  DragStartEvent,
  UniqueIdentifier,
} from "@dnd-kit/core";
import { Plus } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { useNavigate } from "react-router";
import type { Card, Pipeline, Stage } from "../api/types";
import { useMoveDeal } from "../api/queries";
import { useNotify } from "../components/Toasts";
import { money } from "../lib/format";
import { boardTotals, findCard, moveCard } from "../lib/pipeline";
import type { Columns } from "../lib/pipeline";
import { announce, INSTRUCTIONS } from "./announcements";
import { Column, columnId } from "./Column";
import { CardFace, DealCard, HELP_ID } from "./DealCard";
import { keyboardTarget } from "./keyboard";

type Spot = { stage: Stage; index: number };
// A constant: a new object each render would make dnd-kit draw all 1,000 cards again.
// A pointer drag starts only after 5px, so a click still opens the deal.
const POINTER = { activationConstraint: { distance: 5 } };
const SILENT = {
  onDragStart: () => undefined,
  onDragOver: () => undefined,
  onDragEnd: () => undefined,
  onDragCancel: () => undefined,
};
const ACCESSIBILITY = { announcements: SILENT };

export function Board({ pipeline, onAdd }: { pipeline: Pipeline; onAdd: (stage: Stage | null) => void }) {
  const today = pipeline.today;
  const navigate = useNavigate();
  const notify = useNotify();
  const move = useMoveDeal((message) => notify(`That move didn't work: ${message}`, { error: true }));

  // While a card is being moved, the board shows this copy; the cache is untouched until the drop.
  const [preview, setPreview] = useState<Columns | null>(null);
  const [dragging, setDragging] = useState<Card | null>(null);
  const [lifted, setLifted] = useState<{ id: number; origin: Spot } | null>(null);
  const [message, setMessage] = useState("");
  const dropping = useRef(false);
  const focusId = useRef<number | null>(null);
  const columns = preview ?? pipeline.stages;
  const totals = boardTotals(columns);
  const columnsRef = useRef(columns);
  columnsRef.current = columns;

  // Collisions, after dnd-kit's multiple-containers example: whatever is under the pointer, and in
  // a column, its closest card. With nothing under the pointer (the gap between columns), the last
  // target stays; the example's fallback to the card the drag overlaps most made a card bounce
  // between two columns. Just after a card changes column, its own place is the target for a frame.
  const lastOver = useRef<UniqueIdentifier | null>(null);
  const justMoved = useRef(false);
  const collisions: CollisionDetection = useCallback((args) => {
    let overId = getFirstCollision(pointerWithin(args), "id");
    if (overId != null) {
      const key = String(overId);
      if (key.startsWith("column:")) {
        const ids = columnsRef.current.find((c) => columnId(c.stage) === key)?.deals.map((d) => d.id) ?? [];
        const cards = args.droppableContainers.filter((c) => ids.includes(Number(c.id)));
        if (cards.length > 0) overId = closestCenter({ ...args, droppableContainers: cards })[0]?.id ?? overId;
      }
      lastOver.current = overId;
      return [{ id: overId }];
    }
    if (justMoved.current) lastOver.current = args.active.id;
    return lastOver.current != null ? [{ id: lastOver.current }] : [];
  }, []);
  useEffect(() => {
    const frame = requestAnimationFrame(() => (justMoved.current = false));
    return () => cancelAnimationFrame(frame);
  }, [preview]);

  // A drop updates the cache; the copy is dropped once that update arrives, so nothing flickers.
  useEffect(() => {
    if (dropping.current) {
      dropping.current = false;
      setPreview(null);
    }
  }, [pipeline]);

  // A card that changes column is drawn again, so focus follows it there.
  useEffect(() => {
    if (focusId.current === null) return;
    const el = document.querySelector<HTMLElement>(`[data-card-id="${focusId.current}"]`);
    if (el && document.activeElement !== el) el.focus();
    if (!lifted) focusId.current = null;
  });

  const sensors = useSensors(useSensor(PointerSensor, POINTER));

  function spot(cols: Columns, id: number) {
    const found = findCard(cols, id);
    return found && { name: found.card.name, stage: found.stage, index: found.index, size: found.size };
  }

  /** Sends the move if the card ended somewhere new; otherwise just drops the copy. */
  function commit(cols: Columns, id: number) {
    const from = findCard(pipeline.stages, id);
    const to = findCard(cols, id);
    if (!from || !to || (from.stage === to.stage && from.index === to.index)) {
      setPreview(null);
      return;
    }
    dropping.current = true;
    move.mutate({ id, stage: to.stage, index: to.index });
  }

  // ---- Pointer ----

  function onDragStart({ active }: DragStartEvent) {
    const found = findCard(pipeline.stages, Number(active.id));
    setDragging(found?.card ?? null);
    setPreview(pipeline.stages);
  }

  /** Where the pointer is: a column, or a card in one (above or below its middle). */
  function overSpot(cols: Columns, event: DragOverEvent | DragEndEvent): Spot | null {
    const { active, over } = event;
    if (!over) return null;
    const id = String(over.id);
    if (id.startsWith("column:")) {
      const stage = id.slice(7) as Stage;
      const column = cols.find((c) => c.stage === stage)!;
      const own = column.deals.findIndex((d) => d.id === Number(active.id));
      return { stage, index: own >= 0 ? column.deals.length - 1 : column.deals.length };
    }
    const found = findCard(cols, Number(over.id));
    if (!found) return null;
    const rect = active.rect.current.translated;
    const below = rect !== null && rect.top > over.rect.top + over.rect.height / 2;
    return { stage: found.stage, index: found.index + (below ? 1 : 0) };
  }

  function onDragOver(event: DragOverEvent) {
    if (!preview) return;
    const id = Number(event.active.id);
    const target = overSpot(preview, event);
    const current = findCard(preview, id);
    // Within a column, the sortable list shows the gap; the card changes column here.
    if (!target || !current || target.stage === current.stage) return;
    justMoved.current = true;
    setPreview(moveCard(preview, id, target.stage, target.index, today));
  }

  function onDragEnd(event: DragEndEvent) {
    const id = Number(event.active.id);
    setDragging(null);
    if (!preview || !event.over) {
      setPreview(null);
      return;
    }
    const current = findCard(preview, id)!;
    let next = preview;
    if (String(event.over.id) !== columnId(current.stage) && Number(event.over.id) !== id) {
      const over = findCard(preview, Number(event.over.id));
      if (over && over.stage === current.stage) next = moveCard(preview, id, current.stage, over.index, today);
    }
    setPreview(next);
    const s = spot(next, id);
    if (s) setMessage(announce.dropped(s));
    commit(next, id);
  }

  // ---- Keyboard ----

  function onKey(event: KeyboardEvent<HTMLElement>, card: Card) {
    const key = event.key;
    if (!lifted) {
      if (key === " ") {
        event.preventDefault();
        const found = findCard(pipeline.stages, card.id)!;
        setLifted({ id: card.id, origin: { stage: found.stage, index: found.index } });
        setPreview(pipeline.stages);
        focusId.current = card.id;
        setMessage(announce.pickedUp(spot(pipeline.stages, card.id)!));
      } else if (key === "Enter") {
        navigate(`/deals/${card.id}`);
      }
      return;
    }
    if (lifted.id !== card.id) return;
    const cols = preview ?? pipeline.stages;
    if (key.startsWith("Arrow")) {
      event.preventDefault();
      const target = keyboardTarget(cols, card.id, key);
      if (!target) return;
      const next = moveCard(cols, card.id, target.stage, target.index, today);
      setPreview(next);
      setMessage(announce.moved(spot(next, card.id)!));
    } else if (key === "Enter") {
      // Only Space drops a card (spec 6.8). Enter does nothing while a card is picked up.
      event.preventDefault();
    } else if (key === " ") {
      event.preventDefault();
      setLifted(null);
      focusId.current = card.id;
      setMessage(announce.dropped(spot(cols, card.id)!));
      commit(cols, card.id);
    } else if (key === "Escape") {
      event.preventDefault();
      setLifted(null);
      setPreview(null);
      focusId.current = card.id;
      setMessage(announce.cancelled(spot(pipeline.stages, card.id)!));
    } else if (key === "Tab") {
      // Leaving the card puts it back, as Escape does.
      setLifted(null);
      setPreview(null);
      setMessage(announce.cancelled(spot(pipeline.stages, card.id)!));
    }
  }

  // ---- Stable callbacks, so the memoized cards aren't drawn again on every change ----

  const latest = useRef({ onKey, onMoveTo, navigate });
  useEffect(() => {
    latest.current = { onKey, onMoveTo, navigate };
  });
  const keyHandler = useCallback((e: KeyboardEvent<HTMLElement>, c: Card) => latest.current.onKey(e, c), []);
  const moveHandler = useCallback((c: Card, s: Stage) => latest.current.onMoveTo(c, s), []);
  const openHandler = useCallback((id: number) => latest.current.navigate(`/deals/${id}`), []);

  // ---- Menu ----

  function onMoveTo(card: Card, stage: Stage) {
    focusId.current = card.id;
    setMessage(announce.movedTo(card.name, stage));
    move.mutate({ id: card.id, stage, index: 0 });
  }

  return (
    <>
      <div className="pipe-head">
        <h1>Pipeline</h1>
        <div className="pipe-figs">
          <span className="pipe-fig">
            Open deals <b data-testid="open-value">{money(totals.value)}</b>
          </span>
          <span className="pipe-fig">
            Expected revenue <b data-testid="open-expected">{money(totals.expected)}</b>
          </span>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => onAdd(null)}>
          <Plus className="icon" aria-hidden />
          Add deal
        </button>
      </div>
      <p id={HELP_ID} className="visually-hidden">
        {INSTRUCTIONS}
      </p>
      <div className="visually-hidden" role="status" aria-live="assertive" data-testid="announcer">
        {message}
      </div>
      <DndContext
        sensors={sensors}
        collisionDetection={collisions}
        onDragStart={onDragStart}
        onDragOver={onDragOver}
        onDragEnd={onDragEnd}
        onDragCancel={() => {
          setDragging(null);
          setPreview(null);
        }}
        accessibility={ACCESSIBILITY}
      >
        <div className="board">
          {columns.map((column) => (
            <Column key={column.stage} stage={column.stage} deals={column.deals} onAdd={onAdd}>
              {column.deals.map((card) => (
                <DealCard
                  key={card.id}
                  card={card}
                  today={today}
                  lifted={lifted?.id === card.id}
                  onOpen={openHandler}
                  onKey={keyHandler}
                  onMoveTo={moveHandler}
                />
              ))}
            </Column>
          ))}
        </div>
        {/* No drop animation: the card is already in place when it's dropped, and the animation
            could leave the overlay lying over the card, catching the next press. */}
        <DragOverlay dropAnimation={null}>
          {dragging && (
            <article className="card is-overlay" aria-hidden>
              <CardFace card={dragging} today={today} />
            </article>
          )}
        </DragOverlay>
      </DndContext>
    </>
  );
}
