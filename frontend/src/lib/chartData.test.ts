import { describe, expect, it } from "vitest";
import { funnelRows, monthPoints, niceTicks } from "./chartData";

describe("monthPoints", () => {
  it("gives 12 month labels, with the year on the first month and on January", () => {
    const points = monthPoints([], "2027-03-09");
    expect(points.map((p) => p.label)).toEqual([
      "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec", "Jan", "Feb", "Mar",
    ]);
    expect(points.map((p) => p.year)).toEqual([
      "2026", null, null, null, null, null, null, null, null, "2027", null, null,
    ]);
    expect(points[11]).toMatchObject({ month: "2027-03", long: "March 2027", partial: true });
    expect(points.filter((p) => p.partial)).toHaveLength(1);
  });

  it("shows zero for months with no deals won", () => {
    const points = monthPoints(
      [
        { month: "2026-02", value: 12_500, count: 2 },
        { month: "2026-12", value: 4_000, count: 1 },
      ],
      "2026-12-17",
    );
    expect(points[0]).toMatchObject({ month: "2026-01", label: "Jan", year: "2026", value: 0, count: 0 });
    expect(points[1]).toMatchObject({ month: "2026-02", value: 12_500, count: 2 });
    expect(points[11]).toMatchObject({ month: "2026-12", value: 4_000, count: 1 });
    expect(points.filter((p) => p.count === 0)).toHaveLength(10);
  });
});

describe("funnelRows", () => {
  it("makes each bar's width relative to the largest bar", () => {
    const rows = funnelRows([
      { stage: "new", value: 200, count: 4 },
      { stage: "qualified", value: 150, count: 3 },
      { stage: "won", value: 50, count: 1 },
    ]);
    expect(rows.map((r) => r.width)).toEqual([100, 75, 25]);
  });

  it("draws no bars when there's nothing to show", () => {
    expect(funnelRows([{ stage: "new", value: 0, count: 0 }])[0].width).toBe(0);
  });
});

describe("niceTicks", () => {
  it("steps in round numbers from zero past the largest value", () => {
    expect(niceTicks(331_000, 4)).toEqual([0, 100_000, 200_000, 300_000, 400_000]);
    expect(niceTicks(4, 4)).toEqual([0, 1, 2, 3, 4]);
    expect(niceTicks(0, 4)).toEqual([0, 1]);
  });
});
