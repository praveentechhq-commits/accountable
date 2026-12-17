// A wrapper around fetch that turns the API's error replies into typed errors (spec section 5).
import { useSyncExternalStore } from "react";

export type Blocker = { kind: "organization" | "contact" | "deal"; id: number; name: string };

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export class NotFoundError extends ApiError {}
export class ConflictError extends ApiError {
  constructor(
    message: string,
    public blockers: Blocker[],
  ) {
    super(409, message);
  }
}
export class ValidationError extends ApiError {
  constructor(
    message: string,
    public errors: Record<string, string>,
  ) {
    super(422, message);
  }
}
/** The request failed, or the reply wasn't the API's own: the backend isn't running. */
export class ServerDownError extends Error {
  constructor() {
    super("Accountable can't reach its server. Check that it's running, then refresh.");
  }
}

// ---- The server-down flag, shown by the app shell ----

let serverDown = false;
const listeners = new Set<() => void>();

export function setServerDown(value: boolean): void {
  if (serverDown === value) return;
  serverDown = value;
  listeners.forEach((listener) => listener());
}

export function useServerDown(): boolean {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => serverDown,
  );
}

// ---- Requests ----

type Json = Record<string, unknown> | unknown[] | null;

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ServerDownError();
  }

  const text = await response.text();
  let data: Json | undefined;
  try {
    data = text ? (JSON.parse(text) as Json) : null;
  } catch {
    data = undefined; // Not JSON: not a reply from the API.
  }
  const detail =
    data && !Array.isArray(data) && typeof data.detail === "string" ? data.detail : undefined;

  if (response.ok) {
    if (data === undefined) throw new ServerDownError();
    setServerDown(false);
    return data as T;
  }
  if (response.status >= 500 && detail === undefined) throw new ServerDownError();
  setServerDown(false);

  const message = detail ?? "Something went wrong.";
  const obj = (data ?? {}) as Record<string, unknown>;
  if (response.status === 404) throw new NotFoundError(404, message);
  if (response.status === 409) throw new ConflictError(message, (obj.blockers as Blocker[]) ?? []);
  if (response.status === 422) {
    throw new ValidationError(message, (obj.errors as Record<string, string>) ?? {});
  }
  throw new ApiError(response.status, message);
}

export const api = {
  get: <T>(path: string) => request<T>("GET", path),
  post: <T>(path: string, body?: unknown) => request<T>("POST", path, body ?? {}),
  patch: <T>(path: string, body: unknown) => request<T>("PATCH", path, body),
  delete: <T = null>(path: string) => request<T>("DELETE", path),
};

/** A query string from the values that are set. */
export function qs(params: Record<string, string | number | null | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== null && value !== undefined && value !== "") search.set(key, String(value));
  }
  const s = search.toString();
  return s ? `?${s}` : "";
}
