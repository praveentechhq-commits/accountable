import { expect, test } from "./fixtures";

const PAGES = [
  { link: "Dashboard", path: "/", heading: "Dashboard" },
  { link: "Organizations", path: "/organizations", heading: "Organizations" },
  { link: "Contacts", path: "/contacts", heading: "Contacts" },
  { link: "Deals", path: "/deals", heading: "Deals" },
  { link: "Pipeline", path: "/pipeline", heading: "Pipeline" },
];

test("the health check names the test database", async ({ api }) => {
  expect(await api.get("/health")).toEqual({ ok: true, database: "accountable-e2e.db" });
});

test("/ shows the dashboard in the app shell", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();
  const nav = page.getByRole("navigation", { name: "Main" });
  await expect(nav.getByRole("link", { name: "Dashboard" })).toHaveAttribute("aria-current", "page");
});

test("each navigation link opens its page, with one heading", async ({ page }) => {
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "Main" });
  for (const { link, path, heading } of PAGES) {
    await nav.getByRole("link", { name: link }).click();
    await expect(page).toHaveURL(path);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(heading);
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  }
});

test("the skip link is the first thing Tab reaches", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip to content" })).toBeFocused();
});

test("an unknown address shows a not-found page", async ({ page }) => {
  await page.goto("/nowhere");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("This page doesn't exist");
});

test("each list page shows sample rows", async ({ page }) => {
  for (const path of ["/organizations", "/contacts", "/deals"]) {
    await page.goto(path);
    await expect(page.locator("tbody tr")).toHaveCount(25);
    await expect(page.getByText(/^1–25$/)).toBeVisible();
  }
});

test("with /api cut off, the server-down message appears", async ({ page, errors }) => {
  errors.allow(/Failed to load resource/);
  // Only the API: a glob like **/api/** would also catch Vite's /src/api/ modules.
  await page.route((url) => url.pathname.startsWith("/api/"), (route) => route.abort("connectionrefused"));
  await page.goto("/organizations");
  await expect(page.getByRole("alert")).toHaveText(
    "Accountable can't reach its server. Check that it's running, then refresh.",
    { timeout: 15_000 },
  );
});
