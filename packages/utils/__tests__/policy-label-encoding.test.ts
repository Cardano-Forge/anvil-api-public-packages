import { describe, expect, it } from "vitest";
import { decodePolicyLabel, encodePolicyLabel } from "../src/policy-label-encoding";

describe("Policy Label Functions", () => {
  describe("encodePolicyLabel", () => {
    it("should encode a valid policy label", () => {
      expect(encodePolicyLabel(12345)).toBe("03039560");
      expect(encodePolicyLabel(0)).toBe("00000000");
      expect(encodePolicyLabel(65535)).toBe("0ffff240");
    });

    it("should encode a label with a zero byte or a zero checksum", () => {
      expect(encodePolicyLabel(256)).toBe("00100150");
      expect(encodePolicyLabel(263)).toBe("00107000");
    });

    it("should return error for invalid input", () => {
      expect(encodePolicyLabel(-1)).toBeInstanceOf(Error);
      expect(encodePolicyLabel(65536)).toBeInstanceOf(Error);
    });
  });

  describe("decodePolicyLabel", () => {
    it("should decode a valid policy label", () => {
      expect(decodePolicyLabel("03039560")).toBe(12345);
      expect(decodePolicyLabel("00000000")).toBe(0);
      expect(decodePolicyLabel("0ffff240")).toBe(65535);
    });

    it("should return error for invalid input", () => {
      expect(decodePolicyLabel("invalidlabel")).toBeInstanceOf(Error);
      expect(decodePolicyLabel("0303061c1")).toBeInstanceOf(Error);
      expect(decodePolicyLabel("030306")).toBeInstanceOf(Error);
    });
  });
});
