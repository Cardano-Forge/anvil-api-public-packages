import { expect, test } from "vitest";
import { compare } from "../src";

test("compare", () => {
  expect(compare("arst", "arst")).toBe(true);
  expect(compare(true, true)).toBe(true);
  expect(compare(true, false)).toBe(false);
  expect(compare(123, 123)).toBe(true);
  expect(compare<unknown>(123, "123")).toBe(false);
  expect(compare({}, {})).toBe(true);
  expect(compare({ a: "arst" }, { a: "arst" })).toBe(true);
  expect(compare({ a: "arst", b: "arst" }, { a: "arst" })).toBe(false);
  expect(compare({ a: [{ b: "arst" }] }, { a: [{ b: "arst" }] })).toBe(true);
  expect(compare({ a: [{ b: "arst" }] }, { a: [{ c: "arst" }] })).toBe(false);
  expect(
    compare(
      {
        a: {
          b: new Map([
            ["a", { b: "b" }],
            ["c", { d: "d" }],
          ]),
        },
      },
      {
        a: {
          b: new Map([
            ["a", { b: "b" }],
            ["c", { d: "d" }],
          ]),
        },
      },
    ),
  ).toBe(true);
  expect(
    compare(
      {
        a: {
          b: new Map([
            ["a", { b: "b" }],
            ["c", { d: "e" }],
          ]),
        },
      },
      {
        a: {
          b: new Map([
            ["a", { b: "b" }],
            ["c", { d: "d" }],
          ]),
        },
      },
    ),
  ).toBe(false);
  expect(
    compare(
      { a: { b: new Set([{ a: "a" }, { b: "b" }]) } },
      { a: { b: new Set([{ a: "a" }, { b: "b" }]) } },
    ),
  ).toBe(true);
});
