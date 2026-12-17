import { describe, expect, it } from "vitest";
import { nextSort, readTableState, writeTableState } from "./tableState";

const read = (s: string) => readTableState(new URLSearchParams(s));
const write = (s: string, change: object) => writeTableState(new URLSearchParams(s), change).toString();

describe("tableState", () => {
  it("reads search, sort, order, page and status from the address", () => {
    expect(read("q=acme&sort=industry&order=desc&page=3&status=lead")).toEqual({
      q: "acme",
      sort: "industry",
      order: "desc",
      page: 3,
      status: "lead",
    });
  });

  it("falls back to name, A to Z, page 1", () => {
    expect(read("")).toEqual({ q: "", sort: "name", order: "asc", page: 1, status: "" });
    expect(read("page=-2&order=sideways").page).toBe(1);
    expect(read("order=sideways").order).toBe("asc");
  });

  it("writes changes back, leaving defaults out", () => {
    expect(write("", { sort: "industry", order: "desc" })).toBe("sort=industry&order=desc");
    expect(write("sort=industry", { sort: "name" })).toBe("");
    expect(write("q=acme", { page: 2 })).toBe("q=acme&page=2");
    expect(write("", { status: "customer" })).toBe("status=customer");
  });

  it("goes back to page 1 on a new search", () => {
    expect(write("q=acme&page=4", { q: "acmes" })).toBe("q=acmes");
    expect(write("page=4", { status: "lead" })).toBe("status=lead");
    expect(write("page=4", { sort: "industry" })).toBe("sort=industry");
  });

  it("keeps other parameters", () => {
    expect(write("tab=x", { q: "a" })).toBe("tab=x&q=a");
  });

  it("flips the order on the same heading and starts a new one A to Z", () => {
    const state = read("sort=name");
    expect(nextSort(state, "name")).toEqual({ sort: "name", order: "desc" });
    expect(nextSort(read("sort=name&order=desc"), "name")).toEqual({ sort: "name", order: "asc" });
    expect(nextSort(state, "value")).toEqual({ sort: "value", order: "asc" });
  });
});
