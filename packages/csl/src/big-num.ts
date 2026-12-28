import type { BigNum } from "@emurgo/cardano-serialization-lib-nodejs-gc";

export function lt(lhs: BigNum, rhs: BigNum): boolean {
  return lhs.less_than(rhs);
}

export function lte(lhs: BigNum, rhs: BigNum): boolean {
  return lhs.compare(rhs) < 1;
}

export function gt(lhs: BigNum, rhs: BigNum): boolean {
  return lhs.compare(rhs) > 0;
}

export function gte(lhs: BigNum, rhs: BigNum): boolean {
  return lhs.compare(rhs) > -1;
}

export function eq(lhs: BigNum, rhs: BigNum): boolean {
  return lhs.compare(rhs) === 0;
}
