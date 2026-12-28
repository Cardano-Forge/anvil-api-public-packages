import { isOk } from "trynot";
import { assert, describe, expect, it } from "vitest";
import { fromValue, toValue } from "../src";

describe("Value to Assets", () => {
  it("Asset to value and vice versa", () => {
    // Asset: https://preprod.cardanoscan.io/token/14cd4f0d1c8f34e7f735ed1924ca6b60c3f41a64
    const value = toValue({
      assets: [
        {
          policyId: "1af660e4c58514a2f0ea167deca340381e55bed4aea60bc09c211417",
          assetName: "416e76696c5465737431383031",
          quantity: 1,
        },
      ],
    });
    assert(isOk(value));
    expect(value.to_hex()).toStrictEqual(
      "8200a1581c1af660e4c58514a2f0ea167deca340381e55bed4aea60bc09c211417a14d416e76696c546573743138303101",
    );
    const converted = fromValue(value);
    assert(isOk(converted));
    assert(converted.assets);
    // 4D is added by CSL as a prefix.
    expect(converted.assets[0].assetName).toStrictEqual("416e76696c5465737431383031");
    expect(converted.assets[0].policyId).toStrictEqual(
      "1af660e4c58514a2f0ea167deca340381e55bed4aea60bc09c211417",
    );
    expect(converted.assets[0].quantity).toBe(1n);
  });
});
