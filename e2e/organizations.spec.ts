import { expect, pick, row, test, uniqueName } from "./fixtures";

test("add an organization, with the required-field message first", async ({ page }) => {
  const name = uniqueName("Northwind");
  await page.goto("/organizations");
  await page.getByRole("button", { name: "Add organization" }).first().click();
  const dialog = page.getByRole("dialog", { name: "Add organization" });
  await expect(dialog.getByRole("textbox", { name: /Name/ })).toBeFocused();
  await dialog.getByRole("button", { name: "Add organization" }).click();
  await expect(dialog.getByText("Required", { exact: true }).last()).toBeVisible();
  await expect(dialog.locator(".field-error")).toHaveText("Required");
  await dialog.getByRole("textbox", { name: /Name/ }).fill(name);
  await dialog.getByRole("combobox", { name: "Industry" }).fill("Retail");
  await dialog.getByRole("textbox", { name: "Website" }).fill("northwind.example");
  await dialog.getByRole("button", { name: "Add organization" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("status")).toContainText("Organization saved");

  await page.getByRole("searchbox", { name: "Search organizations" }).fill(name.toUpperCase());
  await expect(page).toHaveURL(/q=/);
  await expect(row(page, name)).toHaveCount(1);
  await expect(row(page, name).getByRole("link", { name: "northwind.example" })).toHaveAttribute(
    "href",
    "https://northwind.example",
  );
});

test("sort by a heading with the mouse and with Enter", async ({ page }) => {
  await page.goto("/organizations");
  const industry = page.getByRole("columnheader", { name: /Industry/ });
  await industry.getByRole("button").click();
  await expect(industry).toHaveAttribute("aria-sort", "ascending");
  await expect(page).toHaveURL(/sort=industry/);
  await industry.getByRole("button").click();
  await expect(industry).toHaveAttribute("aria-sort", "descending");
  await expect(page.locator("tbody tr").first().locator("td").nth(1)).toHaveText("Retail");

  const name = page.getByRole("columnheader", { name: /Name/ });
  await name.getByRole("button").focus();
  await page.keyboard.press("Enter");
  await expect(name).toHaveAttribute("aria-sort", "ascending");
  await expect(page).not.toHaveURL(/sort=/);
});

test("edit an organization, and the change is still there after a refresh", async ({ page, api }) => {
  const org = await api.org({ industry: "Retail" });
  const renamed = uniqueName("Renamed");
  await page.goto(`/organizations?q=${encodeURIComponent(org.name)}`);
  await row(page, org.name).getByRole("button", { name: `Edit ${org.name}` }).click();
  const dialog = page.getByRole("dialog", { name: "Edit organization" });
  await expect(dialog.getByRole("textbox", { name: /Name/ })).toHaveValue(org.name);
  await dialog.getByRole("textbox", { name: /Name/ }).fill(renamed);
  await dialog.getByRole("textbox", { name: "Notes" }).fill("Prefers email.");
  await dialog.getByRole("button", { name: "Save changes" }).click();
  await expect(dialog).toBeHidden();
  await page.goto(`/organizations/${org.id}`);
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(renamed);
  await expect(page.getByText("Prefers email.")).toBeVisible();
});

test("an organization with contacts can't be deleted; an empty one can", async ({ page, api }) => {
  const busy = await api.org();
  const contact = await api.contact({ organization_id: busy.id });
  await page.goto(`/organizations?q=${encodeURIComponent(busy.name)}`);
  await page.getByRole("button", { name: `Delete ${busy.name}` }).click();
  const blocked = page.getByRole("dialog", { name: `${busy.name} can't be deleted` });
  await expect(blocked.getByRole("link", { name: contact.name })).toHaveAttribute("href", `/contacts/${contact.id}`);
  await expect(blocked.getByRole("button", { name: "Delete" })).toHaveCount(0);
  await blocked.getByRole("button", { name: "Close" }).click();
  await expect(blocked).toBeHidden();

  const empty = await api.org();
  await page.goto(`/organizations?q=${encodeURIComponent(empty.name)}`);
  await page.getByRole("button", { name: `Delete ${empty.name}` }).click();
  const confirm = page.getByRole("dialog", { name: `Delete ${empty.name}?` });
  await confirm.getByRole("button", { name: "Delete" }).click();
  await expect(confirm).toBeHidden();
  await expect(page.getByText(`No organizations match "${empty.name}".`)).toBeVisible();
  const reply = await page.request.get(`/api/organizations/${empty.id}`);
  expect(reply.status()).toBe(404);
});

test("an organization's page lists its contacts and deals, and Add contact starts there", async ({ page, api }) => {
  const org = await api.org();
  const contact = await api.contact({ organization_id: org.id, job_title: "CFO" });
  const deal = await api.deal({ organization_id: org.id, contact_id: contact.id, value: 12500 });
  await page.goto(`/organizations/${org.id}`);
  const contacts = page.getByRole("region", { name: "Contacts" });
  await expect(contacts.getByRole("link", { name: contact.name })).toBeVisible();
  await expect(contacts.getByText("CFO")).toBeVisible();
  const deals = page.getByRole("region", { name: "Deals" });
  await expect(deals.getByRole("link", { name: deal.name })).toBeVisible();
  await expect(deals.getByText("$12,500")).toBeVisible();

  await contacts.getByRole("button", { name: "Add contact" }).click();
  const dialog = page.getByRole("dialog", { name: "Add contact" });
  await expect(dialog.getByRole("combobox", { name: /Organization/ })).toHaveValue(org.name);
  const newName = uniqueName("Newcomer");
  await dialog.getByRole("textbox", { name: /Name/ }).fill(newName);
  await dialog.getByRole("button", { name: "Add contact" }).click();
  await expect(dialog).toBeHidden();
  await expect(contacts.getByRole("link", { name: newName })).toBeVisible();
});

test("Back returns to the same search, sort and page", async ({ page, api }) => {
  for (let i = 0; i < 26; i++) await api.org({ name: uniqueName("Backtrack") });
  await page.goto("/organizations");
  await page.getByRole("searchbox", { name: "Search organizations" }).fill("backtrack");
  await expect(page).toHaveURL(/q=backtrack/);
  await page.getByRole("columnheader", { name: /Name/ }).getByRole("button").click();
  await expect(page).toHaveURL(/order=desc/);
  await page.getByRole("button", { name: "Next" }).click();
  await expect(page).toHaveURL(/page=2/);
  await expect(page.getByText(/Page 2 of/)).toBeVisible();
  await expect(page.locator("tbody tr")).toHaveCount(1);
  const url = page.url();
  const link = page.locator("tbody").getByRole("link").first();
  const name = await link.textContent();
  await link.click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(name!);
  await page.goBack();
  expect(page.url()).toBe(url);
  await expect(page.getByRole("searchbox", { name: "Search organizations" })).toHaveValue("backtrack");
  await expect(page.getByText(/Page 2 of/)).toBeVisible();
});

test("the organization picker finds records by typing", async ({ page, api }) => {
  const org = await api.org();
  await page.goto("/contacts");
  await page.getByRole("button", { name: "Add contact" }).first().click();
  await pick(page, /Organization/, org.name);
});
