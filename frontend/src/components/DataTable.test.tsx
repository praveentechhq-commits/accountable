import { createColumnHelper } from "@tanstack/react-table";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { DataTable } from "./DataTable";
import type { Features } from "./DataTable";

type Row = { id: number; name: string; value: number };
const helper = createColumnHelper<Features, Row>();
const columns = [
  helper.accessor("name", { header: "Name" }),
  helper.accessor("value", { header: "Value" }),
];
const ROWS: Row[] = [
  { id: 1, name: "Acme", value: 10 },
  { id: 2, name: "Bluewater", value: 20 },
];

function setup(props: Partial<Parameters<typeof DataTable<Row>>[0]> = {}) {
  const onSort = vi.fn();
  const onClearSearch = vi.fn();
  const onAdd = vi.fn();
  render(
    <DataTable<Row>
      caption="Contacts"
      columns={columns}
      rows={ROWS}
      sort="name"
      order="asc"
      onSort={onSort}
      noun="contacts"
      search=""
      onClearSearch={onClearSearch}
      addLabel="Add contact"
      onAdd={onAdd}
      numeric={["value"]}
      {...props}
    />,
  );
  return { onSort, onClearSearch, onAdd };
}

describe("DataTable", () => {
  it("says when a search finds nothing, with a button to clear it", async () => {
    const { onClearSearch } = setup({ rows: [], search: "acme" });
    expect(screen.getByText('No contacts match "acme".')).toBeVisible();
    await userEvent.click(screen.getByRole("button", { name: "Clear search" }));
    expect(onClearSearch).toHaveBeenCalled();
  });

  it("says when the table is empty and offers the Add button", async () => {
    const { onAdd } = setup({ rows: [] });
    expect(screen.getByText("There are no contacts yet.")).toBeVisible();
    await userEvent.click(screen.getByRole("button", { name: "Add contact" }));
    expect(onAdd).toHaveBeenCalled();
  });

  it("marks the sorted heading with aria-sort", () => {
    setup({ sort: "value", order: "desc" });
    expect(screen.getByRole("columnheader", { name: /Value/ })).toHaveAttribute("aria-sort", "descending");
    expect(screen.getByRole("columnheader", { name: /Name/ })).not.toHaveAttribute("aria-sort");
  });

  it("sorts when a heading is clicked or Enter is pressed", async () => {
    const { onSort } = setup();
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: /Name/ }));
    expect(onSort).toHaveBeenLastCalledWith("name", "desc");
    screen.getByRole("button", { name: /Value/ }).focus();
    await user.keyboard("{Enter}");
    expect(onSort).toHaveBeenLastCalledWith("value", "asc");
  });

  it("renders a row per item", () => {
    setup();
    expect(screen.getAllByRole("row")).toHaveLength(3);
    expect(screen.getByRole("cell", { name: "20" })).toHaveClass("is-num");
  });
});
