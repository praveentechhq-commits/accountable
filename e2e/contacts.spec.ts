import { expect, pick, row, test, uniqueName } from "./fixtures";

test("add a lead", async ({ page, api }) => {
  const org = await api.org();
  const name = uniqueName("Lena Lead");
  await page.goto("/contacts");
  await page.getByRole("button", { name: "Add contact" }).first().click();
  const dialog = page.getByRole("dialog", { name: "Add contact" });
  await dialog.getByRole("textbox", { name: /Name/ }).fill(name);
  await pick(page, /Organization/, org.name);
  await expect(dialog.getByRole("combobox", { name: "Status" })).toHaveValue("lead");
  await dialog.getByRole("textbox", { name: "Email" }).fill("lena@example.com");
  await dialog.getByRole("button", { name: "Add contact" }).click();
  await expect(dialog).toBeHidden();
  await page.getByRole("searchbox", { name: "Search contacts" }).fill(name);
  await expect(row(page, name).getByText("Lead", { exact: true })).toBeVisible();
  await expect(row(page, name).getByRole("link", { name: org.name })).toBeVisible();
});

test("the status filter shows its counts and filters the table", async ({ page, api }) => {
  const counts = (await api.get("/contacts")).counts;
  await page.goto("/contacts");
  const filters = page.getByRole("group", { name: "Filter by status" });
  await expect(filters.getByRole("button", { name: `All ${counts.all}` })).toHaveAttribute("aria-pressed", "true");
  const customers = filters.getByRole("button", { name: `Customers ${counts.customer}` });
  await customers.click();
  await expect(customers).toHaveAttribute("aria-pressed", "true");
  await expect(page).toHaveURL(/status=customer/);
  const statuses = page.locator("tbody tr td:nth-child(6)");
  await expect(statuses.first()).toHaveText("Customer");
  for (const text of await statuses.allTextContents()) expect(text).toBe("Customer");
  await expect(page.getByText(`of ${counts.customer}`)).toBeVisible();
});

test("search and sort contacts", async ({ page, api }) => {
  const org = await api.org({ name: uniqueName("Zephyr Labs") });
  const a = await api.contact({ organization_id: org.id, name: uniqueName("Aaron") });
  const b = await api.contact({ organization_id: org.id, name: uniqueName("Bea") });
  await page.goto("/contacts");
  await page.getByRole("searchbox", { name: "Search contacts" }).fill(org.name.toLowerCase());
  await expect(page.locator("tbody tr")).toHaveCount(2);
  await expect(page.locator("tbody tr").first()).toContainText(a.name);
  await page.getByRole("columnheader", { name: /Name/ }).getByRole("button").click();
  await expect(page.locator("tbody tr").first()).toContainText(b.name);
});

test("edit a contact", async ({ page, api }) => {
  const contact = await api.contact();
  await page.goto(`/contacts?q=${encodeURIComponent(contact.name)}`);
  await page.getByRole("button", { name: `Edit ${contact.name}` }).click();
  const dialog = page.getByRole("dialog", { name: "Edit contact" });
  await dialog.getByRole("textbox", { name: "Job title" }).fill("Head of Finance");
  await dialog.getByRole("combobox", { name: "Status" }).selectOption("qualified");
  await dialog.getByRole("button", { name: "Save changes" }).click();
  await expect(dialog).toBeHidden();
  await expect(row(page, contact.name)).toContainText("Head of Finance");
  await expect(row(page, contact.name)).toContainText("Qualified");
});

test("a deal's main contact can't be deleted; another contact is, with their activities", async ({ page, api }) => {
  const busy = await api.contact();
  const deal = await api.deal({ organization_id: busy.organization_id, contact_id: busy.id });
  await page.goto(`/contacts?q=${encodeURIComponent(busy.name)}`);
  await page.getByRole("button", { name: `Delete ${busy.name}` }).click();
  const blocked = page.getByRole("dialog", { name: `${busy.name} can't be deleted` });
  await expect(blocked.getByRole("link", { name: deal.name })).toBeVisible();
  await blocked.getByRole("button", { name: "Close" }).click();

  const free = await api.contact();
  await api.activity({ contact_id: free.id });
  await api.activity({ contact_id: free.id, type: "call" });
  await page.goto(`/contacts?q=${encodeURIComponent(free.name)}`);
  await page.getByRole("button", { name: `Delete ${free.name}` }).click();
  const confirm = page.getByRole("dialog", { name: `Delete ${free.name}?` });
  await expect(confirm.getByText("This also deletes 2 activities.")).toBeVisible();
  await confirm.getByRole("button", { name: "Delete" }).click();
  await expect(confirm).toBeHidden();
  await expect(page.getByText(`No contacts match "${free.name}".`)).toBeVisible();
});

test("a contact's page links to the organization and shows their deals and timeline", async ({ page, api }) => {
  const org = await api.org();
  const contact = await api.contact({ organization_id: org.id, email: "pat@example.com" });
  const deal = await api.deal({ organization_id: org.id, contact_id: contact.id });
  await api.activity({ contact_id: contact.id, description: "Met at the trade fair" });
  await page.goto(`/contacts/${contact.id}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(contact.name);
  await expect(page.getByRole("link", { name: org.name })).toHaveAttribute("href", `/organizations/${org.id}`);
  await expect(page.getByRole("link", { name: "pat@example.com" })).toHaveAttribute("href", "mailto:pat@example.com");
  await expect(page.getByRole("region", { name: "Deals" }).getByRole("link", { name: deal.name })).toBeVisible();
  await expect(page.getByRole("region", { name: "Timeline" }).getByText("Met at the trade fair")).toBeVisible();
});
