import { describe, expect, it } from "vitest";
import type { Card, Stage } from "../api/types";
import { STAGES } from "../lib/stages";
import { announce } from "./announcements";
import { keyboardTarget } from "./keyboard";

const c = (id: number, stage: Stage) => ({ id, stage }) as Card;
const columns = STAGES.map((s) => ({
  stage: s.key,
  deals: s.key === "new" ? [c(1, "new"), c(2, "new"), c(3, "new")] : s.key === "qualified" ? [c(4, "qualified")] : [],
}));

describe("keyboardTarget", () => {
  it("moves within a column and stops at its ends", () => {
    expect(keyboardTarget(columns, 2, "ArrowUp")).toEqual({ stage: "new", index: 0 });
    expect(keyboardTarget(columns, 2, "ArrowDown")).toEqual({ stage: "new", index: 2 });
    expect(keyboardTarget(columns, 1, "ArrowUp")).toBeNull();
    expect(keyboardTarget(columns, 3, "ArrowDown")).toBeNull();
  });

  it("moves between columns, keeping the position where it can", () => {
    expect(keyboardTarget(columns, 3, "ArrowRight")).toEqual({ stage: "qualified", index: 1 });
    expect(keyboardTarget(columns, 4, "ArrowRight")).toEqual({ stage: "proposal", index: 0 });
    expect(keyboardTarget(columns, 1, "ArrowLeft")).toBeNull();
  });
});

describe("announcements", () => {
  it("names the deal, the stage and the position", () => {
    expect(announce.moved({ name: "Acme Annual Plan", stage: "negotiation", index: 1, size: 5 })).toBe(
      "Acme Annual Plan moved to Negotiation, position 2 of 5.",
    );
  });
});
