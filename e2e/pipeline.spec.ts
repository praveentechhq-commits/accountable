import type { Locator, Page, Route } from "@playwright/test";
import { expect, pick, test, todayIso, uniqueName } from "./fixtures";
import type { Api } from "./fixtures";

const MOVE = /\/api\/deals\/\d+\/move$/;
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const column = (page: Page, stage: string) => page.getByRole("region", { name: new RegExp(`^${stage}, `) });
const card = (scope: Page | Locator, name: string) =>
  scope.getByRole("article", { name: new RegExp(`^${escape(name)},`) });
const money = (text: string | null) => Number((text ?? "").replace(/[$,]/g, ""));

/** Drags with the mouse in small steps, so dnd-kit sees the drag start (plan, Risks). */
async function drag(page: Page, from: Locator, to: Locator) {
  const a = (await from.boundingBox())!;
  const b = (await to.boundingBox())!;
  await page.mouse.move(a.x + a.width / 2, a.y + 12);
  await page.mouse.down();
  await page.mouse.move(a.x + a.width / 2, a.y + 24, { steps: 4 });
  const x = b.x + b.width / 2;
  const y = b.y + Math.min(b.height / 2, 40);
  await page.mouse.move(x, y, { steps: 20 });
  await page.mouse.move(x, y + 2, { steps: 2 });
  await page.mouse.up();
}

/** Holds back the server's replies to moves until release() (all of them, or only the first). */
async function holdMoves(page: Page, { firstOnly = false } = {}) {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => (release = resolve));
  let count = 0;
  await page.route(MOVE, async (route: Route) => {
    count += 1;
    if (!firstOnly || count === 1) await gate;
    await route.continue();
  });
  return release;
}

async function stageIds(api: Api, stage: string): Promise<number[]> {
  const pipeline = await api.get("/pipeline");
  return pipeline.stages.find((s: { stage: string }) => s.stage === stage).deals.map((d: { id: number }) => d.id);
}

test("drag a card to another column: the totals change before the server replies", async ({ page, api }) => {
  const deal = await api.deal({ value: 10_000 });
  await page.goto("/pipeline");
  const expected = page.getByTestId("open-expected");
  const before = money(await expected.textContent());
  const release = await holdMoves(page);

  await drag(page, card(page, deal.name), column(page, "Proposal").locator(".col-head"));
  await expect(card(column(page, "Proposal"), deal.name)).toBeVisible();
  // 5% of $10,000 became 40%: $500 became $4,000, while the reply is still held back.
  await expect(expected).toHaveText(`$${(before + 3_500).toLocaleString("en-US")}`);
  const reply = page.waitForResponse(MOVE);
  release();
  expect((await reply).status()).toBe(200);

  await page.goto(`/deals?q=${encodeURIComponent(deal.name)}`);
  const row = page.getByRole("row").filter({ hasText: deal.name });
  await expect(row).toContainText("Proposal");
  await expect(row).toContainText("40%");
  await row.getByRole("link", { name: deal.name }).click();
  await expect(page.getByRole("region", { name: "Timeline" })).toContainText("Moved from New to Proposal");
});

test("drag a card within its column, and it stays there after a refresh", async ({ page, api }) => {
  const lower = await api.deal();
  const upper = await api.deal(); // Newest at the top of New.
  await page.goto("/pipeline");
  const ids = await stageIds(api, "new");
  expect(ids.slice(0, 2)).toEqual([upper.id, lower.id]);
  await drag(page, card(page, upper.name), card(page, lower.name));
  await expect.poll(async () => (await stageIds(api, "new")).slice(0, 2)).toEqual([lower.id, upper.id]);
  await page.reload();
  const names = column(page, "New").getByRole("article");
  await expect(names.nth(0)).toHaveAccessibleName(new RegExp(`^${escape(lower.name)},`));
  await expect(names.nth(1)).toHaveAccessibleName(new RegExp(`^${escape(upper.name)},`));
});

test("two quick drags: neither card jumps back", async ({ page, api }) => {
  const first = await api.deal();
  const second = await api.deal();
  await page.goto("/pipeline");
  const release = await holdMoves(page, { firstOnly: true });
  await drag(page, card(page, first.name), column(page, "Qualified").locator(".col-head"));
  await drag(page, card(page, second.name), column(page, "Negotiation").locator(".col-head"));
  await expect(card(column(page, "Qualified"), first.name)).toBeVisible();
  await expect(card(column(page, "Negotiation"), second.name)).toBeVisible();
  release();
  await expect.poll(async () => (await api.get(`/deals/${first.id}`)).stage).toBe("qualified");
  await expect.poll(async () => (await api.get(`/deals/${second.id}`)).stage).toBe("negotiation");
  // Still there once every reply is in, and after a refresh.
  await page.waitForTimeout(500);
  await expect(card(column(page, "Qualified"), first.name)).toBeVisible();
  await expect(card(column(page, "Negotiation"), second.name)).toBeVisible();
  await page.reload();
  await expect(card(column(page, "Qualified"), first.name)).toBeVisible();
  await expect(card(column(page, "Negotiation"), second.name)).toBeVisible();
});

test("move a card with the keyboard alone, and cancel another with Escape", async ({ page, api }) => {
  const other = await api.deal();
  const deal = await api.deal();
  await page.goto("/pipeline");
  const announcer = page.getByTestId("announcer");
  await page.getByRole("button", { name: "Add deal", exact: true }).focus();
  await page.keyboard.press("Tab");
  await expect(card(page, deal.name)).toBeFocused();
  await page.keyboard.press("Space");
  await expect(announcer).toContainText(`Picked up ${deal.name} in New, position 1 of`);
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  await expect(announcer).toContainText(new RegExp(`^${escape(deal.name)} moved to Proposal, position 2 of \\d+\\.$`));
  await page.keyboard.press("Space");
  await expect(announcer).toContainText(`${deal.name} dropped in Proposal, position 2 of`);
  await expect(card(page, deal.name)).toBeFocused();
  await expect.poll(async () => (await stageIds(api, "proposal")).indexOf(deal.id)).toBe(1);

  await card(page, other.name).focus();
  await page.keyboard.press("Space");
  await page.keyboard.press("ArrowRight");
  await expect(card(column(page, "Qualified"), other.name)).toBeVisible();
  // Only Space drops a card: Enter leaves it picked up, and doesn't open the deal.
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/pipeline$/);
  await expect(announcer).not.toContainText("dropped");
  await page.keyboard.press("Escape");
  await expect(announcer).toContainText(`Move cancelled. ${other.name} is back in New`);
  await expect(card(column(page, "New"), other.name)).toBeVisible();
  expect((await api.get(`/deals/${other.id}`)).stage).toBe("new");
});

test("Enter opens the deal; so does a click", async ({ page, api }) => {
  const deal = await api.deal();
  await page.goto("/pipeline");
  await card(page, deal.name).focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(`/deals/${deal.id}`);
  await page.goBack();
  await card(page, deal.name).getByRole("heading").click();
  await expect(page).toHaveURL(`/deals/${deal.id}`);
});

test("move a card with Move to in its menu", async ({ page, api }) => {
  const deal = await api.deal();
  await page.goto("/pipeline");
  await page.getByRole("button", { name: `Move or open ${deal.name}` }).click();
  await page.getByRole("menuitem", { name: "Negotiation" }).click();
  await expect(card(column(page, "Negotiation"), deal.name)).toBeVisible();
  await expect(page).toHaveURL("/pipeline");
  await expect.poll(async () => (await stageIds(api, "negotiation"))[0]).toBe(deal.id);
  expect((await api.get(`/deals/${deal.id}`)).probability).toBe(70);
});

test("Add deal in a column starts the deal at that stage, at the top", async ({ page, api }) => {
  const contact = await api.contact();
  const org = await api.get(`/organizations/${contact.organization_id}`);
  const name = uniqueName("Column deal");
  await page.goto("/pipeline");
  await page.getByRole("button", { name: "Add deal to Proposal" }).click();
  const dialog = page.getByRole("dialog", { name: "Add deal to Proposal" });
  await expect(dialog.getByRole("combobox", { name: "Stage" })).toHaveValue("proposal");
  await expect(dialog.getByRole("textbox", { name: "Probability" })).toHaveValue("40");
  await dialog.getByRole("textbox", { name: /Name/ }).fill(name);
  await pick(page, /Organization/, org.name);
  await pick(page, /Main contact/, contact.name);
  await dialog.getByRole("button", { name: "Add deal" }).click();
  await expect(dialog).toBeHidden();
  await expect(column(page, "Proposal").getByRole("article").first()).toHaveAccessibleName(
    new RegExp(`^${escape(name)},`),
  );
});

test("drag to Won: today's date and a customer; then back to an open stage", async ({ page, api }) => {
  const deal = await api.deal({ close_date: "2027-06-30" });
  expect((await api.get(`/contacts/${deal.contact_id}`)).status).toBe("lead");
  await page.goto("/pipeline");
  await drag(page, card(page, deal.name), column(page, "Won").locator(".col-head"));
  await expect(card(column(page, "Won"), deal.name)).toBeVisible();
  await expect.poll(async () => (await api.get(`/deals/${deal.id}`)).stage).toBe("won");
  const won = await api.get(`/deals/${deal.id}`);
  expect([won.probability, won.close_date]).toEqual([100, todayIso()]);
  expect((await api.get(`/contacts/${deal.contact_id}`)).status).toBe("customer");
  await drag(page, card(page, deal.name), column(page, "Negotiation").locator(".col-head"));
  await expect.poll(async () => (await api.get(`/deals/${deal.id}`)).stage).toBe("negotiation");
  const reopened = await api.get(`/deals/${deal.id}`);
  expect([reopened.probability, reopened.close_date]).toEqual([70, todayIso()]);
});

test("a late card shows the Late badge", async ({ page, api }) => {
  const pipeline = await api.get("/pipeline");
  const late = pipeline.stages.flatMap((s: { deals: { name: string; is_late: boolean }[] }) => s.deals).find(
    (d: { is_late: boolean }) => d.is_late,
  );
  if (!late) throw new Error("the sample data has late deals");
  await page.goto("/pipeline");
  await expect(card(page, late.name)).toHaveAccessibleName(/, late$/);
  await expect(card(page, late.name).getByText("Late")).toBeVisible();
});

test("a refused move puts the card back and says why", async ({ page, api, errors }) => {
  errors.allow(/Failed to load resource: the server responded with a status of 409/);
  const deal = await api.deal();
  await page.goto("/pipeline");
  await page.route(MOVE, (route) =>
    route.fulfill({ status: 409, json: { detail: "This deal is locked for review.", blockers: [] } }),
  );
  await drag(page, card(page, deal.name), column(page, "Proposal").locator(".col-head"));
  await expect(page.getByRole("status").filter({ hasText: "That move didn't work" })).toContainText(
    "This deal is locked for review.",
  );
  await expect(card(column(page, "New"), deal.name)).toBeVisible();
  await expect(card(column(page, "Proposal"), deal.name)).toHaveCount(0);
  expect((await api.get(`/deals/${deal.id}`)).stage).toBe("new");
});
