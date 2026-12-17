import { screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { mockApi, renderWithApp } from "../test/render";
import { DeleteDialog } from "./DeleteDialog";

afterEach(() => vi.unstubAllGlobals());

describe("DeleteDialog", () => {
  it("offers no Delete button when the delete check fails", async () => {
    mockApi((url) =>
      url.pathname === "/api/contacts/4/delete-check"
        ? { status: 500, body: { detail: "Database is locked." } }
        : undefined,
    );
    renderWithApp(<DeleteDialog kind="contacts" target={{ id: 4, name: "Ann Acme" }} onClose={vi.fn()} />);
    expect(await screen.findByText(/Couldn't check what's linked to it/)).toBeVisible();
    expect(screen.queryByRole("button", { name: "Delete" })).toBeNull();
    expect(screen.getByRole("button", { name: "Close" })).toBeVisible();
    // The dialog no longer asks to delete, or warns about undoing it.
    expect(screen.getByRole("dialog", { name: "Ann Acme can't be deleted right now" })).toBeVisible();
    expect(screen.queryByText("This can't be undone.")).toBeNull();
  });
});
