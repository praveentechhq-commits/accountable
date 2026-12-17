// One deal on the board (spec 6.8): click or Enter opens it, Space picks it up, and its menu moves it.
import * as Menu from "@radix-ui/react-dropdown-menu";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { CalendarDays, Ellipsis } from "lucide-react";
import { memo, useState } from "react";
import type { KeyboardEvent, MouseEvent } from "react";
import type { Card, Stage } from "../api/types";
import { LateBadge } from "../components/Badges";
import { money, shortDate, shortMoney } from "../lib/format";
import { STAGES } from "../lib/stages";

export const HELP_ID = "pipeline-help";

type Props = {
  card: Card;
  today: string;
  lifted?: boolean;
  onOpen?: (id: number) => void;
  onKey?: (event: KeyboardEvent<HTMLElement>, card: Card) => void;
  onMoveTo?: (card: Card, stage: Stage) => void;
};

function cardLabel(card: Card, today: string): string {
  const closes = card.close_date ? `, closes ${shortDate(card.close_date, today)}` : "";
  return `${card.name}, ${card.organization.name}, ${money(card.value)}${closes}${card.is_late ? ", late" : ""}`;
}

/** The card's face, shared by the board and the copy that follows the pointer. */
export function CardFace({ card, today, menu }: { card: Card; today: string; menu?: React.ReactNode }) {
  return (
    <>
      <div className="card-head">
        <h3 className="card-name">{card.name}</h3>
        {menu}
      </div>
      <p className="card-org">{card.organization.name}</p>
      {card.is_late && (
        <p className="card-late">
          <LateBadge />
        </p>
      )}
      <div className="card-foot">
        <span className="card-value">{shortMoney(card.value)}</span>
        {card.close_date && (
          <span className="card-date">
            <CalendarDays className="icon" aria-hidden />
            {shortDate(card.close_date, today)}
          </span>
        )}
      </div>
    </>
  );
}

const stop = (event: { stopPropagation: () => void }) => event.stopPropagation();

/**
 * The card's "Move or open" menu. With 1,000 cards, a Radix menu in each one made every drag slow,
 * so each card starts with a plain button, and the menu is mounted the first time it's opened.
 */
function CardMenu({ card, onOpen, onMoveTo }: Pick<Props, "card" | "onOpen" | "onMoveTo">) {
  const [mounted, setMounted] = useState(false);
  const label = `Move or open ${card.name}`;
  const icon = <Ellipsis className="icon" aria-hidden />;
  if (!mounted) {
    return (
      <button
        type="button"
        className="card-menu"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={false}
        onPointerDown={stop}
        onClick={(event) => {
          event.stopPropagation();
          setMounted(true);
        }}
        onKeyDown={(event) => {
          event.stopPropagation();
          if (event.key === "ArrowDown") {
            event.preventDefault();
            setMounted(true);
          }
        }}
      >
        {icon}
      </button>
    );
  }
  return (
    <Menu.Root defaultOpen>
      <Menu.Trigger className="card-menu" aria-label={label} onPointerDown={stop} onKeyDown={stop}>
        {icon}
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content className="menu" align="end" sideOffset={4} onPointerDown={stop} onKeyDown={stop} onClick={stop}>
          <Menu.Item className="menu-item" onSelect={() => onOpen?.(card.id)}>
            Open deal
          </Menu.Item>
          <Menu.Separator className="menu-sep" />
          <Menu.Label className="menu-label">Move to</Menu.Label>
          {STAGES.filter((s) => s.key !== card.stage).map((s) => (
            <Menu.Item key={s.key} className="menu-item" onSelect={() => onMoveTo?.(card, s.key)}>
              <span className="dot" style={{ background: s.color }} aria-hidden />
              {s.name}
            </Menu.Item>
          ))}
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}

/**
 * The card's contents. dnd-kit draws every card again as a drag starts, so the contents are
 * memoized apart from the sortable wrapper: only the wrapper is redrawn.
 */
const CardBody = memo(function CardBody({
  card,
  today,
  onOpen,
  onMoveTo,
}: Pick<Props, "card" | "today" | "onOpen" | "onMoveTo">) {
  return <CardFace card={card} today={today} menu={<CardMenu card={card} onOpen={onOpen} onMoveTo={onMoveTo} />} />;
});

/** Memoized: with 1,000 cards, only the cards that change should be drawn again. */
export const DealCard = memo(function DealCard({ card, today, lifted, onOpen, onKey, onMoveTo }: Props) {
  // Only the pointer listeners: the keyboard is handled by the board (keyboard.ts).
  const { setNodeRef, listeners, transform, transition, isDragging } = useSortable({ id: card.id });

  function click(event: MouseEvent<HTMLElement>) {
    const target = event.target as Element;
    // Clicks in the menu (a portal, so outside this element) or on its button don't open the deal.
    if (!event.currentTarget.contains(target) || target.closest(".card-menu")) return;
    onOpen?.(card.id);
  }

  return (
    <article
      ref={setNodeRef}
      {...listeners}
      data-card-id={card.id}
      className={`card${isDragging ? " is-dragging" : ""}${lifted ? " is-lifted" : ""}`}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      tabIndex={0}
      aria-label={cardLabel(card, today)}
      aria-describedby={HELP_ID}
      onClick={click}
      onKeyDown={(event) => event.target === event.currentTarget && onKey?.(event, card)}
    >
      <CardBody card={card} today={today} onOpen={onOpen} onMoveTo={onMoveTo} />
    </article>
  );
});
