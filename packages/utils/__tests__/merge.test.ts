import { describe, expect, it } from "vitest";
import { merge } from "../src/merge";

describe("merge", () => {
  it("should create new objects", () => {
    const a = {};
    const b = {};
    const m = merge(a, b);
    expect(m).not.toBe(a);
    expect(m).not.toBe(b);
  });
  it("should merge objects", () => {
    const a = { a: "a", c: "ac" };
    const b = { b: "b", c: "bc" };
    const m = merge(a, b);
    expect(m).toStrictEqual({ a: "a", b: "b", c: "bc" });
  });
  it("should merge nested objects", () => {
    const a = { a: "a", n: { a: "a", c: "ac" } };
    const b = { b: "b", n: { b: "b", c: "bc" } };
    const m = merge(a, b);
    expect(m).toStrictEqual({ a: "a", b: "b", n: { a: "a", b: "b", c: "bc" } });
  });
  it("should override arrays", () => {
    const a = { arr: ["a", "b"] };
    const b = { arr: ["b", "c"] };
    const m = merge(a, b);
    expect(m).toStrictEqual({ arr: ["b", "c"] });
  });
});
