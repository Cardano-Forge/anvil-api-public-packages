import { describe, expectTypeOf, it } from "vitest";
import type {
  IndexPlaceholder,
  WithIndexPlaceholders,
  WithoutIndexPlaceholders,
} from "./index-placeholder";

type Redeemer = {
  index: number;
  hash: string;
  amount: bigint;
  isValid: boolean;
  proofs: { index: number }[];
  pair: [number, string];
  optionalIndex?: number;
  tag: "first" | "second";
};

type BuiltIns = {
  units: ReadonlyMap<string, number>;
  ids: ReadonlySet<number>;
  bytes: Uint8Array;
  date: Date;
  calculate: (value: number) => number;
};

describe("WithIndexPlaceholders", () => {
  it("accepts a placeholder for each number", () => {
    expectTypeOf<WithIndexPlaceholders<Redeemer>>().toEqualTypeOf<{
      index: number | IndexPlaceholder;
      hash: string;
      amount: bigint;
      isValid: boolean;
      proofs: { index: number | IndexPlaceholder }[];
      pair: [number | IndexPlaceholder, string];
      optionalIndex?: number | IndexPlaceholder;
      tag: "first" | "second";
    }>();
  });

  it("keeps built-ins unchanged", () => {
    expectTypeOf<WithIndexPlaceholders<BuiltIns>>().toEqualTypeOf<BuiltIns>();
  });
});

describe("WithoutIndexPlaceholders", () => {
  it("replaces each placeholder with a number", () => {
    expectTypeOf<WithoutIndexPlaceholders<IndexPlaceholder>>().toEqualTypeOf<number>();
    expectTypeOf<
      WithoutIndexPlaceholders<WithIndexPlaceholders<Redeemer>>
    >().toEqualTypeOf<Redeemer>();
  });

  it("keeps built-ins unchanged", () => {
    expectTypeOf<WithoutIndexPlaceholders<BuiltIns>>().toEqualTypeOf<BuiltIns>();
  });

  it("keeps unknown unchanged", () => {
    expectTypeOf<WithoutIndexPlaceholders<unknown>>().toEqualTypeOf<unknown>();
  });
});
