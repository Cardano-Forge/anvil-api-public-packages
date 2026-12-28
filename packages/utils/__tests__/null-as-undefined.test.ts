import { describe, expect, it } from "vitest";
import { nullAsUndefined } from "../src/null-as-undefined";

describe("nullAsUndefined", () => {
  it("converts null to undefined", () => {
    expect(nullAsUndefined(null)).toBe(undefined);
  });

  it("returns undefined as-is", () => {
    expect(nullAsUndefined(undefined)).toBe(undefined);
  });

  it("returns primitives as-is", () => {
    expect(nullAsUndefined(42)).toBe(42);
    expect(nullAsUndefined("hello")).toBe("hello");
    expect(nullAsUndefined(true)).toBe(true);
  });

  it("converts null values in arrays", () => {
    const input = [1, null, "test", undefined];
    const output = nullAsUndefined(input);
    expect(output).toEqual([1, undefined, "test", undefined]);
  });

  it("converts null values in objects", () => {
    const input = { a: 1, b: null, c: "test" };
    const output = nullAsUndefined(input);
    expect(output).toEqual({ a: 1, b: undefined, c: "test" });
  });

  it("recursively converts nested objects and arrays", () => {
    const input = {
      name: "test",
      data: null,
      nested: {
        value: null,
        items: [{ id: 1 }, null, { id: null }],
      },
      list: [1, null, [null, 2]],
    };
    const output = nullAsUndefined(input);
    expect(output).toEqual({
      name: "test",
      data: undefined,
      nested: {
        value: undefined,
        items: [{ id: 1 }, undefined, { id: undefined }],
      },
      list: [1, undefined, [undefined, 2]],
    });
  });
});
