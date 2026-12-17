import { expect, test, todayIso } from "./fixtures";

test("log a note with a follow-up on a contact", async ({ page, api }) => {
  const contact = await api.contact();
  await api.activity({ contact_id: contact.id, description: "Older note", occurred_at: "2026-01-05T10:00:00Z" });
  await page.goto(`/contacts/${contact.id}`);
  await page.getByRole("button", { name: "Log activity" }).click();
  const dialog = page.getByRole("dialog", { name: `Log activity for ${contact.name}` });
  await expect(dialog.getByRole("radio", { name: "Note" })).toBeChecked();
  await dialog.getByRole("textbox", { name: /Description/ }).fill("Wants a demo for the finance team");
  await dialog.getByLabel("Follow-up date").fill(todayIso(3));
  await dialog.getByRole("button", { name: "Log activity" }).click();
  await expect(dialog).toBeHidden();
  const first = page.getByRole("region", { name: "Timeline" }).getByRole("listitem").first();
  await expect(first).toContainText("Wants a demo for the finance team");
  await expect(first.getByRole("checkbox", { name: "Done" })).not.toBeChecked();
});

test("a call logged on a deal shows on the main contact's timeline with the deal's name", async ({ page, api }) => {
  const deal = await api.deal();
  await page.goto(`/deals/${deal.id}`);
  await page.getByRole("button", { name: "Log activity" }).click();
  const dialog = page.getByRole("dialog", { name: `Log activity for ${deal.name}` });
  await dialog.getByRole("radio", { name: "Call" }).check();
  await dialog.getByRole("textbox", { name: /Description/ }).fill("Talked through the contract");
  await dialog.getByRole("button", { name: "Log activity" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("region", { name: "Timeline" })).toContainText("Talked through the contract");

  await page.goto(`/contacts/${deal.contact_id}`);
  const entry = page.getByRole("region", { name: "Timeline" }).getByRole("listitem").filter({ hasText: "Talked through the contract" });
  await expect(entry.getByRole("link", { name: deal.name })).toHaveAttribute("href", `/deals/${deal.id}`);
});

test("edit a manual entry, then delete it after the confirm", async ({ page, api }) => {
  const contact = await api.contact();
  await api.activity({ contact_id: contact.id, description: "First draft" });
  await page.goto(`/contacts/${contact.id}`);
  await page.getByRole("button", { name: 'Edit "First draft"' }).click();
  const dialog = page.getByRole("dialog", { name: "Edit activity" });
  await dialog.getByRole("textbox", { name: /Description/ }).fill("Second draft");
  await dialog.getByRole("button", { name: "Save changes" }).click();
  await expect(dialog).toBeHidden();
  const timeline = page.getByRole("region", { name: "Timeline" });
  await expect(timeline).toContainText("Second draft");

  await page.getByRole("button", { name: 'Delete "Second draft"' }).click();
  const confirm = page.getByRole("dialog", { name: "Delete this activity?" });
  await confirm.getByRole("button", { name: "Delete" }).click();
  await expect(confirm).toBeHidden();
  await expect(timeline.getByText("Nothing logged yet.")).toBeVisible();
});

test("a stage change in the form shows as an automatic entry with no buttons", async ({ page, api }) => {
  const deal = await api.deal();
  await page.goto(`/deals/${deal.id}`);
  await page.getByRole("button", { name: "Edit" }).click();
  const dialog = page.getByRole("dialog", { name: "Edit deal" });
  await dialog.getByRole("combobox", { name: "Stage" }).selectOption("qualified");
  await dialog.getByRole("button", { name: "Save changes" }).click();
  await expect(dialog).toBeHidden();
  const entry = page.getByRole("region", { name: "Timeline" }).getByRole("listitem").first();
  await expect(entry).toContainText("Moved from New to Qualified");
  await expect(entry).toContainText("Automatic");
  await expect(entry.getByRole("button")).toHaveCount(0);
});
