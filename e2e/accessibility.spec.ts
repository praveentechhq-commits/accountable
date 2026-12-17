import AxeBuilder from "@axe-core/playwright";
import type { Locator, Page } from "@playwright/test";
import { expect, test, uniqueName } from "./fixtures";

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

/** axe's WCAG 2 AA findings, one line each, so a failure says what and where. */
async function violations(page: Page): Promise<string[]> {
  const results = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  return results.violations.flatMap((v) =>
    v.nodes.map((n) => `${v.id}: ${n.target.join(" ")} — ${n.failureSummary?.split("\n")[1]?.trim()}`),
  );
}

/** Presses Tab (or Shift+Tab) until `target` has focus, so only the keyboard is used. */
async function tabTo(page: Page, target: Locator, { back = false } = {}) {
  for (let i = 0; i < 120; i++) {
    if (await target.evaluate((el) => el === document.activeElement)) return;
    await page.keyboard.press(back ? "Shift+Tab" : "Tab");
  }
  throw new Error("Tab never reached the element");
}

test("axe finds no WCAG 2 AA problems on any page", async ({ page, api }) => {
  const deal = (await api.get("/deals?sort=name")).items[0];
  const pages = [
    "/",
    "/organizations",
    `/organizations/${deal.organization.id}`,
    "/contacts",
    `/contacts/${deal.contact.id}`,
    "/deals",
    `/deals/${deal.id}`,
    "/pipeline",
    "/no-such-page",
  ];
  for (const path of pages) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByText("Loading…")).toHaveCount(0);
    expect(await violations(page), path).toEqual([]);
  }
  // The dashboard's chart tables and contact filters too.
  await page.goto("/");
  for (const button of await page.getByRole("button", { name: "Show table" }).all()) await button.click();
  expect(await violations(page), "dashboard tables").toEqual([]);
});

test("axe finds no problems on open forms and delete dialogs", async ({ page, api }) => {
  await page.goto("/deals");
  await page.getByRole("button", { name: "Add deal" }).first().click();
  const form = page.getByRole("dialog", { name: "Add deal" });
  await form.getByRole("button", { name: "Add deal" }).click();
  await expect(form.locator(".field-error").first()).toBeVisible();
  expect(await violations(page), "deal form with errors").toEqual([]);
  await page.keyboard.press("Escape");

  const contact = await api.contact();
  await api.deal({ organization_id: contact.organization_id, contact_id: contact.id });
  await page.goto(`/contacts/${contact.id}`);
  await page.getByRole("button", { name: "Log activity" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  expect(await violations(page), "activity form").toEqual([]);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByRole("dialog", { name: /can't be deleted/ })).toBeVisible();
  expect(await violations(page), "blocked delete dialog").toEqual([]);

  const deal = await api.deal();
  await page.goto(`/deals/${deal.id}`);
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByRole("dialog", { name: `Delete ${deal.name}?` })).toBeVisible();
  expect(await violations(page), "delete dialog").toEqual([]);
});

test("focus is visible on links, buttons, fields, sort headings and cards", async ({ page }) => {
  const outline = (target: Locator) =>
    target.evaluate((el) => {
      const style = getComputedStyle(el);
      return style.outlineStyle !== "none" && parseFloat(style.outlineWidth) >= 2;
    });
  await page.goto("/organizations");
  const targets = [
    page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Contacts" }),
    page.getByRole("button", { name: "Add organization" }),
    page.getByRole("searchbox", { name: "Search organizations" }),
    page.getByRole("columnheader", { name: /Industry/ }).getByRole("button"),
    page.locator("tbody").getByRole("link").first(),
  ];
  for (const target of targets) {
    await tabTo(page, target);
    expect(await outline(target), await target.textContent()).toBe(true);
  }
  await page.goto("/pipeline");
  const card = page.getByRole("article").first();
  await tabTo(page, card);
  expect(await outline(card)).toBe(true);
});

test("a dialog keeps focus inside it, and gives it back when it closes", async ({ page }) => {
  await page.goto("/organizations");
  const opener = page.getByRole("button", { name: "Add organization" });
  await tabTo(page, opener);
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Add organization" });
  await expect(dialog.getByRole("textbox", { name: /Name/ })).toBeFocused();
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press("Tab");
    expect(await dialog.evaluate((el) => el.contains(document.activeElement))).toBe(true);
  }
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();
});

test("a deal can be added and moved on the pipeline with the keyboard alone", async ({ page, api }) => {
  const contact = await api.contact();
  const org = await api.get(`/organizations/${contact.organization_id}`);
  const name = uniqueName("Keyboard deal");
  await page.goto("/pipeline");
  await tabTo(page, page.getByRole("button", { name: "Add deal to Qualified" }));
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Add deal to Qualified" });
  await expect(dialog.getByRole("textbox", { name: /Name/ })).toBeFocused();
  await page.keyboard.type(name);
  await page.keyboard.press("Tab");
  await page.keyboard.type(org.name);
  await expect(page.getByRole("option", { name: org.name, exact: true })).toBeVisible();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  // As a person would, wait until the choice shows before moving on.
  await expect(dialog.getByRole("combobox", { name: /Organization/ })).toHaveValue(org.name);
  await expect(dialog.getByRole("combobox", { name: /Main contact/ })).toBeEnabled();
  await page.keyboard.press("Tab");
  await expect(dialog.getByRole("combobox", { name: /Main contact/ })).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("option", { name: contact.name })).toBeVisible();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(dialog.getByRole("combobox", { name: /Main contact/ })).toHaveValue(contact.name);
  await tabTo(page, dialog.getByRole("button", { name: "Add deal" }));
  await page.keyboard.press("Enter");
  await expect(dialog).toBeHidden();

  const card = page.getByRole("article", { name: new RegExp(`^${name},`) });
  await expect(card).toBeVisible();
  // Focus went back to the column's Add deal button; the new card is at the top of that column.
  await expect(page.getByRole("button", { name: "Add deal to Qualified" })).toBeFocused();
  await tabTo(page, card, { back: true });
  await page.keyboard.press("Space");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Space");
  await expect(page.getByTestId("announcer")).toContainText(`${name} dropped in Proposal, position 1 of`);
  const deals = (await api.get(`/deals?q=${encodeURIComponent(name)}`)).items;
  await expect.poll(async () => (await api.get(`/deals/${deals[0].id}`)).stage).toBe("proposal");
});

test("with reduced motion switched on, nothing animates", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const bars = page.locator(".recharts-bar-rectangle path");
  await expect(bars.first()).toBeVisible();
  // The bars are drawn at full height straight away, with no animation in between.
  const heights = () => bars.evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().height)));
  const first = await heights();
  await page.waitForTimeout(600);
  expect(await heights()).toEqual(first);
  const moving = await page.evaluate(() =>
    [...document.querySelectorAll("*")].filter((el) => {
      const s = getComputedStyle(el);
      return parseFloat(s.transitionDuration) > 0 || (s.animationName !== "none" && parseFloat(s.animationDuration) > 0);
    }).length,
  );
  expect(moving).toBe(0);
});
