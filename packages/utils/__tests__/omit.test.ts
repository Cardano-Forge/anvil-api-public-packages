import { describe, expect, it } from "vitest";
import { omit } from "../src/omit";

describe("omit", () => {
  it("should remove keys with falsy values", () => {
    const input = { zero: 0, no: false, empty: "", nothing: null, kept: 1 };
    expect(omit(input, ["zero", "no", "empty", "nothing"])).toStrictEqual({ kept: 1 });
  });

  it("should not change its input", () => {
    const input = { removed: 1, kept: 2 };
    omit(input, ["removed"]);
    expect(input).toStrictEqual({ removed: 1, kept: 2 });
  });
});
