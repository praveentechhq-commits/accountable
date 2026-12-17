import { describe, expect, it } from "vitest";
import {
  dueLabel,
  formatDate,
  formatTime,
  longDate,
  money,
  percent,
  relativeTime,
  shortDate,
  shortMoney,
} from "./format";

const TODAY = "2026-12-17";

describe("money", () => {
  it("shows dollars with commas and no cents", () => {
    expect(money(12500)).toBe("$12,500");
    expect(money(0)).toBe("$0");
    expect(money(1350500)).toBe("$1,350,500");
  });

  it("has a short form for cards and charts", () => {
    expect(shortMoney(950)).toBe("$950");
    expect(shortMoney(12500)).toBe("$12.5k");
    expect(shortMoney(100000)).toBe("$100k");
    expect(shortMoney(1200000)).toBe("$1.2M");
    expect(shortMoney(0)).toBe("$0");
    expect(shortMoney(999_999)).toBe("$1M");
  });
});

describe("dates and times", () => {
  it("formats dates US style", () => {
    expect(formatDate("2026-12-17")).toBe("Dec 17, 2026");
    expect(longDate("2026-12-17")).toBe("Thursday, December 17, 2026");
  });

  it("leaves the year off in the current year", () => {
    expect(shortDate("2026-12-17", TODAY)).toBe("Dec 17");
    expect(shortDate("2027-01-05", TODAY)).toBe("Jan 5, 2027");
  });

  it("formats times in local time", () => {
    const local = new Date(2026, 11, 17, 14, 30);
    expect(formatTime(local.toISOString())).toBe("2:30 PM");
  });
});

describe("relativeTime", () => {
  const now = new Date(2026, 11, 17, 15, 0);
  const ago = (ms: number) => new Date(now.getTime() - ms).toISOString();

  it("counts minutes, hours and days", () => {
    expect(relativeTime(ago(20 * 1000), now)).toBe("Just now");
    expect(relativeTime(ago(5 * 60 * 1000), now)).toBe("5 minutes ago");
    expect(relativeTime(ago(2 * 3600 * 1000), now)).toBe("2 hours ago");
    expect(relativeTime(ago(1 * 3600 * 1000), now)).toBe("1 hour ago");
    expect(relativeTime(ago(26 * 3600 * 1000), now)).toBe("1 day ago");
    expect(relativeTime(ago(7 * 24 * 3600 * 1000), now)).toBe("7 days ago");
  });

  it("shows a date once it's more than a week old", () => {
    const old = new Date(2026, 11, 1, 10, 0).toISOString();
    expect(relativeTime(old, now)).toBe("Dec 1, 2026");
  });
});

describe("dueLabel", () => {
  it("labels overdue, today and coming days", () => {
    expect(dueLabel("2026-12-14", TODAY)).toEqual({ kind: "overdue", text: "3 days overdue" });
    expect(dueLabel("2026-12-16", TODAY)).toEqual({ kind: "overdue", text: "1 day overdue" });
    expect(dueLabel("2026-12-17", TODAY)).toEqual({ kind: "today", text: "Today" });
    expect(dueLabel("2026-12-21", TODAY)).toEqual({ kind: "soon", text: "Mon, Dec 21" });
    expect(dueLabel("2026-12-22", TODAY)).toEqual({ kind: "soon", text: "Tue, Dec 22" });
  });
});

describe("percent", () => {
  it("shows whole percents", () => {
    expect(percent(40)).toBe("40%");
  });
});
