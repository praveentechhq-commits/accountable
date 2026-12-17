import { expect, pick, row, test, todayIso, uniqueName } from "./fixtures";

test("add a deal, choosing from the organization's own contacts", async ({ page, api }) => {
  const org = await api.org();
  const mine = await api.contact({ organization_id: org.id });
  const other = await api.contact();
  const name = uniqueName("Harbor Plan");
  await page.goto("/deals");
  await page.getByRole("button", { name: "Add deal" }).first().click();
  const dialog = page.getByRole("dialog", { name: "Add deal" });
  await dialog.getByRole("textbox", { name: /Name/ }).fill(name);
  await expect(dialog.getByRole("combobox", { name: /Main contact/ })).toBeDisabled();
  await pick(page, /Organization/, org.name);
  const contact = dialog.getByRole("combobox", { name: /Main contact/ });
  await contact.click();
  const options = page.getByRole("listbox", { name: /Main contact/ }).getByRole("option");
  await expect(options).toHaveText([mine.name]);
  await contact.fill(other.name);
  await expect(page.getByText(`Nothing matches "${other.name}".`)).toBeVisible();
  await contact.fill("");
  await page.getByRole("option", { name: mine.name }).click();
  await dialog.getByRole("textbox", { name: "Value" }).fill("25,000");
  await dialog.getByRole("button", { name: "Add deal" }).click();
  await expect(dialog).toBeHidden();

  await page.reload();
  await page.getByRole("searchbox", { name: "Search deals" }).fill(name);
  await expect(row(page, name)).toContainText("$25,000");
  await expect(row(page, name)).toContainText("New");
  await expect(row(page, name)).toContainText("5%");
});

test("changing the stage updates the probability; Won fills in today and locks it", async ({ page, api }) => {
  const deal = await api.deal({ close_date: "2027-03-01" });
  await page.goto(`/deals/${deal.id}`);
  await page.getByRole("button", { name: "Edit" }).click();
  const dialog = page.getByRole("dialog", { name: "Edit deal" });
  const stage = dialog.getByRole("combobox", { name: "Stage" });
  const probability = dialog.getByRole("textbox", { name: "Probability" });
  await stage.selectOption("negotiation");
  await expect(probability).toHaveValue("70");
  await probability.fill("65");
  await stage.selectOption("won");
  await expect(probability).toHaveValue("100");
  await expect(probability).toHaveAttribute("readonly", "");
  await expect(dialog.getByLabel(/Close date/)).toHaveValue(todayIso());
  await dialog.getByRole("button", { name: "Save changes" }).click();
  await expect(dialog).toBeHidden();
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 }).locator("..")).toContainText("Won");
  const saved = await api.get(`/deals/${deal.id}`);
  expect([saved.stage, saved.probability, saved.close_date]).toEqual(["won", 100, todayIso()]);
});

test("a late sample deal shows the Late badge in the table and on its page", async ({ page, api }) => {
  type Row = { name: string; is_late: boolean };
  let late: Row | undefined;
  for (let page = 1; !late; page++) {
    const list = await api.get(`/deals?page=${page}`);
    if (list.items.length === 0) break;
    late = list.items.find((d: Row) => d.is_late);
  }
  if (!late) throw new Error("the sample data has late deals");
  await page.goto(`/deals?q=${encodeURIComponent(late.name)}`);
  await expect(row(page, late.name).getByText("Late")).toBeVisible();
  await row(page, late.name).getByRole("link", { name: late.name }).click();
  await expect(page.getByText("Late").first()).toBeVisible();
});

test("deleting a deal says how many activities go with it", async ({ page, api }) => {
  const deal = await api.deal();
  await api.patch(`/deals/${deal.id}`, { stage: "qualified" });
  await api.activity({ deal_id: deal.id });
  await page.goto(`/deals/${deal.id}`);
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  const confirm = page.getByRole("dialog", { name: `Delete ${deal.name}?` });
  await expect(confirm.getByText("This also deletes 2 activities.")).toBeVisible();
  await confirm.getByRole("button", { name: "Delete" }).click();
  await expect(page).toHaveURL("/deals");
  await expect(page.getByRole("status")).toContainText("Deal deleted");
});
