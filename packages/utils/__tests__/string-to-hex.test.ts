import { describe, expect, it } from "vitest";
import { hexToString, stringToHex } from "../src/string-to-hex";

describe("stringToHex", () => {
  it("should convert an empty string to an empty string", () => {
    expect(stringToHex("")).toBe("");
  });

  it("should convert a single-character string to its hex representation", () => {
    expect(stringToHex("a")).toBe("61");
    expect(stringToHex("1")).toBe("31");
    expect(stringToHex("&")).toBe("26");
  });

  it("should convert a multi-character string to its hex representation", () => {
    expect(stringToHex("hello")).toBe("68656c6c6f");
    expect(stringToHex("TypeScript")).toBe("54797065536372697074");
    expect(stringToHex("1 + 1 = 2")).toBe("31202b2031203d2032");
  });

  it("should encode non-ASCII text as UTF-8", () => {
    expect(stringToHex("é")).toBe("c3a9");
    expect(stringToHex("日")).toBe("e697a5");
  });

  it("should encode a control character as a full byte", () => {
    expect(stringToHex("\n")).toBe("0a");
  });
});

describe("hexToString", () => {
  it("should round trip non-ASCII text", () => {
    expect(hexToString(stringToHex("é日🔨"))).toBe("é日🔨");
  });

  it("should keep different binary names different", () => {
    expect(hexToString("e9ff")).toBe("éÿ");
    expect(hexToString("e9fe")).toBe("éþ");
    expect(hexToString("efbbbf41")).not.toBe(hexToString("41"));
  });
});
