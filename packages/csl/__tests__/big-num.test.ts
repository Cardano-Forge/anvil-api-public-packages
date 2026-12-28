import { BigNum } from "@emurgo/cardano-serialization-lib-nodejs-gc";
import { expect, test } from "vitest";
import { gt, gte, lt, lte } from "../src";

test("lt", () => {
  const one = BigNum.from_str("1");
  const two = BigNum.from_str("2");
  expect(lt(one, two)).toBe(true);
  expect(lt(two, one)).toBe(false);
  expect(lt(one, one)).toBe(false);
});

test("lte", () => {
  const one = BigNum.from_str("1");
  const two = BigNum.from_str("2");
  expect(lte(one, two)).toBe(true);
  expect(lte(two, one)).toBe(false);
  expect(lte(one, one)).toBe(true);
});

test("gt", () => {
  const one = BigNum.from_str("1");
  const two = BigNum.from_str("2");
  expect(gt(one, two)).toBe(false);
  expect(gt(two, one)).toBe(true);
  expect(gt(one, one)).toBe(false);
});

test("gte", () => {
  const one = BigNum.from_str("1");
  const two = BigNum.from_str("2");
  expect(gte(one, two)).toBe(false);
  expect(gte(two, one)).toBe(true);
  expect(gte(one, one)).toBe(true);
});
