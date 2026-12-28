import { describe, expect, it } from "vitest";
import { groupBy } from "./group-by";

describe("groupBy", () => {
  it("should group by boolean and return a tuple", () => {
    const arr = [{ bool: true }, { bool: false }, { bool: true }, { bool: true }, { bool: false }];
    expect(groupBy(arr, (item) => item.bool)).toEqual([
      [{ bool: true }, { bool: true }, { bool: true }],
      [{ bool: false }, { bool: false }],
    ]);
  });

  it("should group by strings and return a map and keep insertion order", () => {
    const arr = [{ str: "b" }, { str: "a" }, { str: "a" }, { str: "b" }, { str: "c" }];

    const map = new Map([
      ["b", [{ str: "b" }, { str: "b" }]],
      ["a", [{ str: "a" }, { str: "a" }]],
      ["c", [{ str: "c" }]],
    ]);
    expect(groupBy(arr, (item) => item.str)).toEqual(map);

    const keys = Array.from(map.keys());
    expect(keys).toEqual(["b", "a", "c"]);
    expect(keys).not.toEqual(["a", "b", "c"]);
  });
});
