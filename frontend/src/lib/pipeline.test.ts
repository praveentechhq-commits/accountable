import { describe, expect, it } from "vitest";
import type { Card, Stage } from "../api/types";
import { STAGES } from "./stages";
import { boardTotals, columnTotals, expectedRevenue, moveCard, placeCard } from "./pipeline";
import type { Columns } from "./pipeline";

const TODAY = "2026-12-17";
const ref = { id: 1, name: "Acme" };

function card(id: number, stage: Stage, value = 1000, probability?: number, close_date: string | null = "2027-01-10"): Card {
  const info = STAGES.find((s) => s.key === stage)!;
  return {
    id,
    name: `Deal ${id}`,
    stage,
    value,
    probability: probability ?? info.probability,
    close_date,
    position: 0,
    is_late: false,
    organization: ref,
    contact: ref,
  };
}

function board(cards: Partial<Record<Stage, Card[]>>): Columns {
  return STAGES.map((s) => ({ stage: s.key, deals: cards[s.key] ?? [] }));
}

const ids = (columns: Columns, stage: Stage) => columns.find((c) => c.stage === stage)!.deals.map((d) => d.id);

describe("moveCard", () => {
  const start = board({
    new: [card(1, "new"), card(2, "new"), card(3, "new")],
    qualified: [card(4, "qualified")],
  });

  it("moves a card within its column", () => {
    const next = moveCard(start, 1, "new", 2, TODAY);
    expect(ids(next, "new")).toEqual([2, 3, 1]);
  });

  it("moves a card to another column, with that stage's probability", () => {
    const next = moveCard(start, 2, "qualified", 0, TODAY);
    expect(ids(next, "new")).toEqual([1, 3]);
    expect(ids(next, "qualified")).toEqual([2, 4]);
    expect(next[1].deals[0]).toMatchObject({ stage: "qualified", probability: 20 });
  });

  it("moves a card into an empty column, and Won takes today's date", () => {
    const next = moveCard(start, 3, "won", 0, TODAY);
    expect(ids(next, "won")).toEqual([3]);
    expect(next[4].deals[0]).toMatchObject({ probability: 100, close_date: TODAY, is_late: false });
  });

  it("moves a card to the end when the index is past it", () => {
    const next = moveCard(start, 4, "new", 99, TODAY);
    expect(ids(next, "new")).toEqual([1, 2, 3, 4]);
  });

  it("marks a reopened card late when its date has passed", () => {
    const old = board({ lost: [card(5, "lost", 100, 0, "2026-11-01")] });
    const next = moveCard(old, 5, "proposal", 0, TODAY);
    expect(next[2].deals[0]).toMatchObject({ probability: 40, close_date: "2026-11-01", is_late: true });
  });

  it("leaves the original unchanged, so a refused move can be undone", () => {
    const before = JSON.stringify(start);
    const next = moveCard(start, 1, "negotiation", 0, TODAY);
    expect(JSON.stringify(start)).toBe(before);
    const undone = placeCard(next, start[0].deals[0], "new", 0);
    expect(JSON.stringify(undone)).toBe(before);
  });
});

describe("totals", () => {
  const columns = board({
    new: [card(1, "new", 10_000), card(2, "new", 5_000)],
    proposal: [card(3, "proposal", 20_000)],
    won: [card(4, "won", 50_000)],
    lost: [card(5, "lost", 7_000)],
  });

  it("counts only open deals on the board", () => {
    expect(boardTotals(columns)).toEqual({ value: 35_000, count: 3, expected: 750 + 8_000 });
  });

  it("gives open columns their expected revenue, and closed ones their value only", () => {
    expect(columnTotals(columns[0])).toEqual({ count: 2, value: 15_000, expected: 750 });
    expect(columnTotals(columns[4])).toEqual({ count: 1, value: 50_000, expected: null });
    expect(columnTotals(columns[5])).toEqual({ count: 1, value: 7_000, expected: null });
  });

  it("changes as soon as a card moves", () => {
    const next = moveCard(columns, 1, "lost", 0, TODAY);
    expect(boardTotals(next)).toEqual({ value: 25_000, count: 2, expected: 250 + 8_000 });
  });

  it("rounds expected revenue once, on the total, like test_pipeline.py", () => {
    const deals = [
      { value: 12345, probability: 5 },
      { value: 9999, probability: 20 },
      { value: 33333, probability: 40 },
      { value: 101, probability: 70 },
    ];
    expect(expectedRevenue(deals)).toBe(16021);
    expect(expectedRevenue([])).toBe(0);
  });
});
