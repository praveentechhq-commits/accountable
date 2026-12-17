import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { mockApi, renderWithApp } from "../test/render";
import { FollowUps } from "./FollowUps";

const ITEM = {
  id: 7,
  description: "Send the proposal",
  follow_up_date: "2026-12-14",
  overdue: true,
  record: { kind: "contact" as const, id: 3, name: "Ann Acme" },
};

afterEach(() => vi.unstubAllGlobals());

describe("FollowUps", () => {
  it("unticks the box and says why when marking done fails", async () => {
    mockApi((url, init) =>
      url.pathname === "/api/activities/7" && init?.method === "PATCH"
        ? { status: 409, body: { detail: "Automatic entries can't be edited.", blockers: [] } }
        : undefined,
    );
    renderWithApp(<FollowUps items={[ITEM]} today="2026-12-17" />);
    const box = screen.getByRole("checkbox", { name: "Mark done: Send the proposal" });
    await userEvent.setup().click(box);
    expect(await screen.findByText(/wasn't marked done: Automatic entries can't be edited/)).toBeVisible();
    await waitFor(() => expect(box).not.toBeChecked());
    expect(box).toBeEnabled();
    // Focus stayed on the box. jsdom doesn't take focus off a disabled box as Chrome does, so the
    // real check is in e2e/dashboard.spec.ts; this one only guards against a lost focus here.
    expect(box).toHaveFocus();
    expect(box).not.toHaveAttribute("aria-disabled");
  });

  it("unticks a failed one even when another was ticked before its save returned", async () => {
    const other = { ...ITEM, id: 8, description: "Book the demo", follow_up_date: "2026-12-18", overdue: false };
    let failFirst: () => void = () => undefined;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const path = new URL(String(input), "http://localhost").pathname;
        if (path === "/api/activities/7") {
          // Held back until the second box is ticked, then refused.
          await new Promise<void>((resolve) => (failFirst = resolve));
          return new Response(JSON.stringify({ detail: "Database is locked.", blockers: [] }), { status: 409 });
        }
        return new Response(JSON.stringify({ id: 8, done: true }), { status: 200 });
      }),
    );
    renderWithApp(<FollowUps items={[ITEM, other]} today="2026-12-17" />);
    const user = userEvent.setup();
    const first = screen.getByRole("checkbox", { name: "Mark done: Send the proposal" });
    await user.click(first);
    // While it saves, it's ticked and marked busy, and another press changes nothing.
    expect(first).toBeChecked();
    expect(first).toHaveAttribute("aria-disabled", "true");
    await user.click(first);
    expect(first).toBeChecked();
    await user.click(screen.getByRole("checkbox", { name: "Mark done: Book the demo" }));
    expect(await screen.findByText("Follow-up done")).toBeVisible();
    failFirst();
    expect(await screen.findByText(/wasn't marked done: Database is locked/)).toBeVisible();
    await waitFor(() => expect(first).not.toBeChecked());
    expect(first).toBeEnabled();
  });

  it("labels an overdue one from the server's today", () => {
    renderWithApp(<FollowUps items={[ITEM]} today="2026-12-17" />);
    expect(screen.getByText("3 days overdue")).toHaveClass("due--overdue");
  });
});
