// Every test fails on a console error, a page error, or a request that leaves 127.0.0.1 (SC8).
import { test as base, expect, type APIRequestContext, type Page } from "@playwright/test";

let counter = 0;
/** A name no other test uses, so tests only change records they created. */
export function uniqueName(prefix: string): string {
  counter += 1;
  return `${prefix} ${Date.now().toString(36).slice(-5)}${counter}`;
}

type ErrorGuard = {
  /** Declare an error the test causes on purpose, such as a refused move. */
  allow: (pattern: RegExp) => void;
  allowed: RegExp[];
};

export type Org = { id: number; name: string };
export type Contact = { id: number; name: string; organization_id: number; status: string };
export type Deal = {
  id: number;
  name: string;
  stage: string;
  probability: number;
  close_date: string | null;
  value: number;
  contact_id: number;
  organization_id: number;
};

export class Api {
  constructor(private request: APIRequestContext) {}

  async get<T = any>(path: string): Promise<T> {
    const response = await this.request.get(`/api${path}`);
    expect(response.ok(), `GET ${path}: ${response.status()}`).toBeTruthy();
    return response.json();
  }

  async post<T = any>(path: string, body: unknown): Promise<T> {
    const response = await this.request.post(`/api${path}`, { data: body });
    expect(response.ok(), `POST ${path}: ${await response.text()}`).toBeTruthy();
    return response.json();
  }

  async patch<T = any>(path: string, body: unknown): Promise<T> {
    const response = await this.request.patch(`/api${path}`, { data: body });
    expect(response.ok(), `PATCH ${path}: ${await response.text()}`).toBeTruthy();
    return response.json();
  }

  org(fields: Record<string, unknown> = {}): Promise<Org> {
    return this.post("/organizations", { name: uniqueName("Org"), ...fields });
  }

  async contact(fields: Record<string, unknown> = {}): Promise<Contact> {
    const organization_id = fields.organization_id ?? (await this.org()).id;
    return this.post("/contacts", { name: uniqueName("Contact"), organization_id, ...fields });
  }

  async deal(fields: Record<string, unknown> = {}): Promise<Deal> {
    let { organization_id, contact_id } = fields as { organization_id?: number; contact_id?: number };
    if (!contact_id) {
      const contact = await this.contact(organization_id ? { organization_id } : {});
      contact_id = contact.id;
      organization_id = contact.organization_id;
    }
    return this.post("/deals", { name: uniqueName("Deal"), organization_id, contact_id, ...fields });
  }

  activity(fields: Record<string, unknown>): Promise<{ id: number }> {
    return this.post("/activities", { type: "note", description: uniqueName("Note"), ...fields });
  }
}

const LOCAL_HOSTS = new Set(["127.0.0.1"]);

export const test = base.extend<{ errors: ErrorGuard; api: Api; page: Page }>({
  errors: async ({}, use) => {
    const allowed: RegExp[] = [];
    await use({ allowed, allow: (pattern) => allowed.push(pattern) });
  },

  api: async ({ request }, use) => {
    await use(new Api(request));
  },

  page: async ({ page, errors }, use) => {
    const problems: string[] = [];
    const leaks: string[] = [];

    page.on("console", (message) => {
      if (message.type() === "error") problems.push(`console: ${message.text()}`);
    });
    page.on("pageerror", (error) => problems.push(`page error: ${error.message}`));

    // Block and fail any request that leaves the computer. This also proves the fonts are bundled.
    await page.route(
      (url) => !(url.protocol === "data:" || url.protocol === "blob:" || LOCAL_HOSTS.has(url.hostname)),
      async (route) => {
        leaks.push(route.request().url());
        await route.abort("blockedbyclient");
      },
    );

    await use(page);

    const unexpected = problems.filter(
      (problem) => !errors.allowed.some((pattern) => pattern.test(problem)),
    );
    expect(unexpected, "console or page errors").toEqual([]);
    expect(leaks, "requests that left the computer").toEqual([]);
  },
});

export { expect };

/** Today's date on this computer, as the app shows it: "2026-12-17". */
export function todayIso(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Choose an option in one of the app's searchable pickers. */
export async function pick(page: Page, label: RegExp | string, text: string): Promise<void> {
  const box = page.getByRole("combobox", { name: label });
  await box.click();
  await box.fill(text);
  await page.getByRole("option", { name: text, exact: true }).click();
  await expect(box).toHaveValue(text);
}

/** The table row that holds this text. */
export function row(page: Page, text: string) {
  return page.getByRole("row").filter({ hasText: text });
}
