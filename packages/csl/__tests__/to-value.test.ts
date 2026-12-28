import { isOk } from "trynot";
import { assert, describe, expect, it } from "vitest";
import { toValue } from "../src";

describe("Asset(s) to value", () => {
  it("Asset to CSL Value Instance", () => {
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
  });

  it("Asset + lovelace to CSL Value Instance", () => {
    const assets = [
      {
        policyId: "1af660e4c58514a2f0ea167deca340381e55bed4aea60bc09c211417",
        assetName: "416e76696c5465737431383031",
        quantity: 1,
      },
    ];
    // Asset: https://preprod.cardanoscan.io/token/14cd4f0d1c8f34e7f735ed1924ca6b60c3f41a64
    const value1 = toValue({ lovelace: 1_000_000, assets });
    const value2 = toValue({ lovelace: "1000000", assets });
    const expected =
      "821a000f4240a1581c1af660e4c58514a2f0ea167deca340381e55bed4aea60bc09c211417a14d416e76696c546573743138303101";
    assert(isOk(value1));
    assert(isOk(value2));
    expect(value1.to_hex()).toStrictEqual(expected);
    expect(value2.to_hex()).toStrictEqual(expected);
  });

  it("Lovelace only to CSL Value Instance", () => {
    // Asset: https://preprod.cardanoscan.io/token/14cd4f0d1c8f34e7f735ed1924ca6b60c3f41a64
    const value = toValue({ lovelace: 2_000_000 });
    assert(isOk(value));
    expect(value.to_hex()).toStrictEqual("1a001e8480");
  });
});
