import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as RDialog from "@radix-ui/react-dialog";
import { mockApi, renderWithApp } from "../test/render";
import { DealForm } from "./DealForm";

const ORGS = [
  { id: 1, name: "Acme" },
  { id: 2, name: "Bluewater Freight" },
];
const CONTACTS: Record<string, { id: number; name: string }[]> = {
  "1": [{ id: 10, name: "Ann Acme" }],
  "2": [
    { id: 20, name: "Ben Blue" },
    { id: 21, name: "Bea Blue" },
  ],
};

function renderForm(onSaved = vi.fn()) {
  // The form's Cancel button is a Radix Dialog.Close, so it needs a dialog around it.
  renderWithApp(
    <RDialog.Root open>
      <RDialog.Content aria-describedby={undefined}>
        <RDialog.Title>Add deal</RDialog.Title>
        <DealForm today="2026-12-17" onSaved={onSaved} />
      </RDialog.Content>
    </RDialog.Root>,
  );
  return onSaved;
}

let posted: unknown[] = [];
let saveReply: { status: number; body: unknown } = { status: 201, body: { id: 99 } };

beforeEach(() => {
  posted = [];
  saveReply = { status: 201, body: { id: 99 } };
  mockApi((url, init) => {
    if (url.pathname === "/api/organizations/options") return { body: ORGS };
    if (url.pathname === "/api/contacts/options") {
      return { body: CONTACTS[url.searchParams.get("organization_id") ?? ""] ?? [] };
    }
    if (url.pathname === "/api/deals" && init?.method === "POST") {
      posted.push(JSON.parse(String(init.body)));
      return saveReply;
    }
    return undefined;
  });
});

afterEach(() => vi.unstubAllGlobals());

async function choose(label: RegExp, option: string) {
  const user = userEvent.setup();
  await user.click(screen.getByRole("combobox", { name: label }));
  await user.click(await screen.findByRole("option", { name: option }));
}

describe("DealForm", () => {
  it("offers no contacts until an organization is chosen, then only its contacts", async () => {
    renderForm();
    const contact = screen.getByRole("combobox", { name: /Main contact/ });
    expect(contact).toBeDisabled();
    await choose(/Organization/, "Bluewater Freight");
    expect(contact).toBeEnabled();
    const user = userEvent.setup();
    await user.click(contact);
    const list = screen.getByRole("listbox", { name: /Main contact/ });
    await within(list).findByRole("option", { name: "Ben Blue" });
    expect(within(list).getAllByRole("option").map((o) => o.textContent)).toEqual(["Ben Blue", "Bea Blue"]);
  });

  it("clears the contact when the organization changes", async () => {
    renderForm();
    await choose(/Organization/, "Bluewater Freight");
    await choose(/Main contact/, "Ben Blue");
    expect(screen.getByRole("combobox", { name: /Main contact/ })).toHaveValue("Ben Blue");
    const org = screen.getByRole("combobox", { name: /Organization/ });
    const user = userEvent.setup();
    await user.clear(org);
    // Clearing the field opens its list.
    await user.click(await screen.findByRole("option", { name: "Acme" }));
    expect(screen.getByRole("combobox", { name: /Main contact/ })).toHaveValue("");
  });

  it("shows Required under each missing field and focuses the first", async () => {
    renderForm();
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Add deal" }));
    expect(await screen.findAllByText("Required", { selector: ".field-error" })).toHaveLength(3);
    expect(screen.getByRole("textbox", { name: /Name/ })).toHaveFocus();
    expect(posted).toEqual([]);
  });

  it("puts the server's 422 messages under their fields", async () => {
    saveReply = {
      status: 422,
      body: {
        detail: "Some fields need attention.",
        errors: { contact_id: "Choose a contact who works at this organization.", value: "Enter 100,000,000 or less." },
      },
    };
    const onSaved = renderForm();
    const user = userEvent.setup();
    await user.type(screen.getByRole("textbox", { name: /Name/ }), "Big deal");
    await choose(/Organization/, "Acme");
    await choose(/Main contact/, "Ann Acme");
    await user.type(screen.getByRole("textbox", { name: /Value/ }), "5000");
    await user.click(screen.getByRole("button", { name: "Add deal" }));
    expect(await screen.findByText("Choose a contact who works at this organization.")).toBeVisible();
    expect(screen.getByText("Enter 100,000,000 or less.")).toBeVisible();
    await waitFor(() => expect(screen.getByRole("combobox", { name: /Main contact/ })).toHaveFocus());
    expect(posted).toEqual([
      {
        name: "Big deal",
        organization_id: 1,
        contact_id: 10,
        stage: "new",
        value: 5000,
        probability: 5,
        close_date: null,
      },
    ]);
    expect(onSaved).not.toHaveBeenCalled();
  });

  it("follows the stage: probability, and today's date for Won", async () => {
    renderForm();
    const user = userEvent.setup();
    const probability = screen.getByRole("textbox", { name: /Probability/ });
    await user.selectOptions(screen.getByRole("combobox", { name: "Stage" }), "proposal");
    expect(probability).toHaveValue("40");
    await user.selectOptions(screen.getByRole("combobox", { name: "Stage" }), "won");
    expect(probability).toHaveValue("100");
    expect(probability).toHaveAttribute("readonly");
    expect(screen.getByLabelText(/Close date/)).toHaveValue("2026-12-17");
  });

  it("keeps a typed probability and date on a stage change, even when they match the old ones", async () => {
    const patched: unknown[] = [];
    mockApi((url, init) => {
      if (url.pathname === "/api/deals/5" && init?.method === "PATCH") {
        patched.push(JSON.parse(String(init.body)));
        return { body: { id: 5 } };
      }
      return undefined;
    });
    const deal = {
      id: 5,
      name: "Acme renewal",
      organization_id: 1,
      contact_id: 10,
      organization: ORGS[0],
      contact: CONTACTS["1"][0],
      stage: "qualified" as const,
      value: 12000,
      probability: 20,
      close_date: "2027-01-15",
      position: 0,
      is_late: false,
      created_at: "2026-12-01T10:00:00Z",
      updated_at: "2026-12-01T10:00:00Z",
    };
    renderWithApp(
      <RDialog.Root open>
        <RDialog.Content aria-describedby={undefined}>
          <RDialog.Title>Edit deal</RDialog.Title>
          <DealForm deal={deal} today="2026-12-17" onSaved={vi.fn()} />
        </RDialog.Content>
      </RDialog.Root>,
    );
    const user = userEvent.setup();
    const probability = screen.getByRole("textbox", { name: /Probability/ });
    await user.selectOptions(screen.getByRole("combobox", { name: "Stage" }), "proposal");
    expect(probability).toHaveValue("40");
    await user.clear(probability);
    await user.type(probability, "20");
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() =>
      expect(patched).toEqual([{ stage: "proposal", probability: 20, close_date: "2027-01-15" }]),
    );
  });
});
