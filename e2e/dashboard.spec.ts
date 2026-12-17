import type { Page } from "@playwright/test";
import { expect, test, todayIso, uniqueName } from "./fixtures";

const money = (n: number) => `$${n.toLocaleString("en-US")}`;
const panel = (page: Page, title: string) => page.getByRole("region", { name: title });

/** The rows of a chart's table, as text: the first cell, then the others. */
async function tableRows(page: Page, title: string): Promise<string[][]> {
  const p = panel(page, title);
  const toggle = p.getByRole("button", { name: "Show table" });
  if ((await toggle.getAttribute("aria-pressed")) !== "true") await toggle.click();
  const rows = p.locator("tbody tr");
  await expect(rows.first()).toBeVisible();
  return rows.evaluateAll((trs) =>
    trs.map((tr) => Array.from(tr.children).map((cell) => cell.textContent ?? "")),
  );
}

test("the tiles, months and funnel match the API", async ({ page, api }) => {
  const d = await api.get("/dashboard");
  await page.goto("/");
  await expect(page.getByTestId("tile-open")).toContainText(money(d.tiles.open_value));
  await expect(page.getByTestId("tile-open")).toContainText(`${d.tiles.open_count} open deals`);
  await expect(page.getByTestId("tile-expected")).toContainText(money(d.tiles.expected_revenue));
  await expect(page.getByTestId("tile-won")).toContainText(money(d.tiles.won_month_value));
  await expect(page.getByTestId("tile-follow-ups")).toContainText(`${d.tiles.overdue_count}overdue`);
  await expect(page.getByTestId("tile-follow-ups")).toContainText(
    `${d.tiles.due_soon_count} due in the next 7 days`,
  );

  // The open pipeline is the sum of the open deals on the pipeline.
  const pipeline = await api.get("/pipeline");
  const open = pipeline.stages
    .filter((s: { stage: string }) => !["won", "lost"].includes(s.stage))
    .flatMap((s: { deals: { value: number }[] }) => s.deals);
  expect(open.reduce((sum: number, deal: { value: number }) => sum + deal.value, 0)).toBe(
    d.tiles.open_value,
  );
  expect(open.length).toBe(d.tiles.open_count);

  const revenue = await tableRows(page, "Revenue won by month");
  expect(revenue.map((r) => r[1])).toEqual(d.months.map((m: { value: number }) => money(m.value)));
  expect(revenue[11][0]).toMatch(/ so far$/);
  const counts = await tableRows(page, "Deals won by month");
  expect(counts.map((r) => r[1])).toEqual(d.months.map((m: { count: number }) => String(m.count)));
  const funnel = await tableRows(page, "Sales funnel");
  expect(funnel).toEqual(
    d.funnel.map((f: { value: number; count: number }) => [
      expect.stringMatching(/ or further along$/),
      money(f.value),
      String(f.count),
    ]),
  );
});

test("hovering a month or a bar shows the exact figure", async ({ page, api }) => {
  const d = await api.get("/dashboard");
  const last = d.months[11];
  await page.goto("/");
  await panel(page, "Revenue won by month").locator(".recharts-line-dots circle").nth(11).hover();
  await expect(page.locator(".tooltip").filter({ hasText: "so far" })).toContainText(
    `${money(last.value)} won`,
  );
  await panel(page, "Deals won by month").locator(".recharts-bar-rectangle").nth(11).hover();
  await expect(page.locator(".tooltip").filter({ hasText: "so far" })).toContainText(
    `${last.count} ${last.count === 1 ? "deal" : "deals"} won`,
  );
  const won = d.funnel.find((f: { stage: string }) => f.stage === "won");
  await page.getByRole("img", { name: /^Won or further along/ }).hover();
  await expect(page.getByRole("tooltip")).toContainText(`${money(won.value)} · ${won.count} deals`);
});

test("marking a deal won changes Won this month, revenue and the funnel", async ({ page, api }) => {
  const before = await api.get("/dashboard");
  const deal = await api.deal({ stage: "negotiation", value: 12_345 });
  await page.goto(`/deals/${deal.id}`);
  await page.getByRole("button", { name: "Edit" }).click();
  const dialog = page.getByRole("dialog", { name: "Edit deal" });
  await dialog.getByRole("combobox", { name: "Stage" }).selectOption("won");
  await dialog.getByRole("button", { name: "Save changes" }).click();
  await expect(dialog).toBeHidden();
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Dashboard" }).click();

  await expect(page.getByTestId("tile-won")).toContainText(
    money(before.tiles.won_month_value + 12_345),
  );
  await expect(page.getByTestId("tile-won")).toContainText(
    `${before.tiles.won_month_count + 1} deals won`,
  );
  const revenue = await tableRows(page, "Revenue won by month");
  expect(revenue[11][1]).toBe(money(before.months[11].value + 12_345));
  const funnel = await tableRows(page, "Sales funnel");
  const wonBefore = before.funnel.find((f: { stage: string }) => f.stage === "won");
  expect(funnel[4].slice(1)).toEqual([money(wonBefore.value + 12_345), String(wonBefore.count + 1)]);
});

test("a follow-up logged for tomorrow is listed, and leaves once done", async ({ page, api }) => {
  const contact = await api.contact();
  const description = uniqueName("Send the renewal terms");
  await page.goto(`/contacts/${contact.id}`);
  await page.getByRole("button", { name: "Log activity" }).click();
  const dialog = page.getByRole("dialog", { name: `Log activity for ${contact.name}` });
  await dialog.getByRole("textbox", { name: /Description/ }).fill(description);
  await dialog.getByLabel("Follow-up date").fill(todayIso(1));
  await dialog.getByRole("button", { name: "Log activity" }).click();
  await expect(dialog).toBeHidden();
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Dashboard" }).click();

  const item = panel(page, "Follow-ups").getByRole("listitem").filter({ hasText: description });
  await expect(item).toBeVisible();
  await expect(item.getByRole("link", { name: contact.name })).toHaveAttribute(
    "href",
    `/contacts/${contact.id}`,
  );
  await item.getByRole("checkbox", { name: `Mark done: ${description}` }).check();
  await expect(item).toHaveCount(0);
  await expect(page.getByRole("status").filter({ hasText: "Follow-up done" })).toBeVisible();
});

test("a follow-up that can't be marked done is unticked, and keeps keyboard focus", async ({
  page,
  api,
  errors,
}) => {
  errors.allow(/Failed to load resource: the server responded with a status of 409/);
  const contact = await api.contact();
  const description = uniqueName("Chase the signature");
  await api.activity({ contact_id: contact.id, description, follow_up_date: todayIso(1) });
  await page.goto("/");
  await page.route("**/api/activities/*", (route) =>
    route.request().method() === "PATCH"
      ? route.fulfill({ status: 409, json: { detail: "That record is locked.", blockers: [] } })
      : route.fallback(),
  );
  const box = panel(page, "Follow-ups").getByRole("checkbox", { name: `Mark done: ${description}` });
  await box.focus();
  await page.keyboard.press("Space");
  await expect(page.getByRole("status").filter({ hasText: "wasn't marked done" })).toContainText(
    "That record is locked.",
  );
  await expect(box).not.toBeChecked();
  await expect(box).toBeFocused();
});

test("overdue follow-ups come first, labelled days overdue", async ({ page }) => {
  await page.goto("/");
  const due = panel(page, "Follow-ups").locator(".fu .due");
  await expect(due.first()).toBeVisible();
  const badges = await due.allTextContents();
  const overdue = badges.filter((b) => /overdue$/.test(b));
  expect(overdue.length).toBeGreaterThan(0);
  expect(badges.slice(0, overdue.length)).toEqual(overdue);
  expect(overdue[0]).toMatch(/^\d+ days? overdue$/);
});

test("recent activity lists the 10 newest, automatic ones included", async ({ page, api }) => {
  const d = await api.get("/dashboard");
  await page.goto("/");
  const recent = panel(page, "Recent activity");
  await expect(recent.getByRole("listitem")).toHaveCount(10);
  await expect(recent.getByRole("listitem").first()).toContainText(d.recent[0].description);
  const automatic = d.recent.filter((a: { automatic: boolean }) => a.automatic).length;
  await expect(recent.getByText("Automatic", { exact: true })).toHaveCount(automatic);
});
