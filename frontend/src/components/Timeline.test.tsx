import { screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { mockApi, renderWithApp } from "../test/render";
import { Timeline } from "./Timeline";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const ENTRY = {
  id: 1,
  type: "note" as const,
  description: "Call back about pricing",
  occurred_at: "2026-12-10T15:00:00Z",
  follow_up_date: "2026-12-14",
  done: false,
  automatic: false,
  overdue: true,
  contact: { id: 3, name: "Ann Acme" },
  deal: null,
};

describe("Timeline", () => {
  it("counts overdue days from the server's today, not the browser's", async () => {
    // The browser's clock says a month later; the server says Dec 17.
    vi.useFakeTimers({ now: new Date("2027-01-20T12:00:00"), toFake: ["Date"] });
    mockApi((url) => (url.pathname === "/api/today" ? { body: { today: "2026-12-17" } } : undefined));
    renderWithApp(<Timeline entries={[ENTRY]} target={{ contact_id: 3 }} />);
    expect(await screen.findByText("3 days overdue")).toHaveClass("due--overdue");
  });
});
