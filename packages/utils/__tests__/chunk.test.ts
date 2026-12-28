import { describe, expect, it } from "vitest";
import { chunk } from "../src/chunk";

describe("chunk", () => {
  describe("string chunking", () => {
    it("should chunk a string into equal parts", () => {
      expect(chunk("hello", 2)).toEqual(["he", "ll", "o"]);
      expect(chunk("world", 2)).toEqual(["wo", "rl", "d"]);
    });

    it("should handle empty string", () => {
      expect(chunk("", 2)).toEqual([]);
    });

    it("should handle chunk size equal to string length", () => {
      expect(chunk("hello", 5)).toEqual(["hello"]);
    });

    it("should handle chunk size larger than string length", () => {
      expect(chunk("hi", 3)).toEqual(["hi"]);
    });

    it("should handle single character chunks", () => {
      expect(chunk("hello", 1)).toEqual(["h", "e", "l", "l", "o"]);
    });
  });

  describe("array chunking", () => {
    it("should chunk an array into equal parts", () => {
      expect(chunk([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
      expect(chunk(["a", "b", "c", "d"], 2)).toEqual([
        ["a", "b"],
        ["c", "d"],
      ]);
    });

    it("should handle empty array", () => {
      expect(chunk([], 2)).toEqual([]);
    });

    it("should handle chunk size equal to array length", () => {
      expect(chunk([1, 2, 3], 3)).toEqual([[1, 2, 3]]);
    });

    it("should handle chunk size larger than array length", () => {
      expect(chunk([1, 2], 3)).toEqual([[1, 2]]);
    });

    it("should handle single element chunks", () => {
      expect(chunk([1, 2, 3], 1)).toEqual([[1], [2], [3]]);
    });

    it("should handle mixed type arrays", () => {
      expect(chunk([1, "a", true, null], 2)).toEqual([
        [1, "a"],
        [true, null],
      ]);
    });
  });

  describe("invalid inputs", () => {
    it("should return empty array for non-string/non-array inputs", () => {
      expect(chunk(123 as unknown as string, 2)).toEqual([]);
      expect(chunk({} as unknown as string, 2)).toEqual([]);
      expect(chunk(null as unknown as string, 2)).toEqual([]);
      expect(chunk(undefined as unknown as string, 2)).toEqual([]);
    });

    it("should handle negative chunk sizes", () => {
      expect(chunk([1, 2, 3], -1)).toEqual([]);
      expect(chunk("hello", -1)).toEqual([]);
    });

    it("should handle zero chunk size", () => {
      expect(chunk([1, 2, 3], 0)).toEqual([]);
      expect(chunk("hello", 0)).toEqual([]);
    });
  });
});
