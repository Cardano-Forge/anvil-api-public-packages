import { expect, test } from "vitest";
import { BigMath } from "../src";

test("max", () => {
  let max = BigMath.max(3n, 2n, 1n);
  expect(max).toBe(3n);
  max = BigMath.max(2n, 3n, 1n);
  expect(max).toBe(3n);
  max = BigMath.max(1n, 2n, 3n);
  expect(max).toBe(3n);
});

test("min", () => {
  let min = BigMath.min(3n, 2n, 1n);
  expect(min).toBe(1n);
  min = BigMath.min(2n, 3n, 1n);
  expect(min).toBe(1n);
  min = BigMath.min(1n, 2n, 3n);
  expect(min).toBe(1n);
});
