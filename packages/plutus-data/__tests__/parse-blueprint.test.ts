import { assert, expect, test } from "vitest";

import { PlutusData } from "@ada-anvil/csl";
import { entries } from "@ada-anvil/utils";

import { plutusBlueprintSchema } from "../src";
import { parseData } from "../src/parse-data";

import { isOk } from "trynot";
import { discriminatedDataKey, variantDiscriminant } from "../src/constants";
import { serializeData } from "../src/serialize-data";
import saleJson from "./data/sale.plutus.json";

const allTestCases = {
  bech32AddressDatum: {
    blueprint: saleJson,
    type: "datum",
    validatorIdx: 0,
    hex: "d8799f9fd8799fd8799fd8799f581cd22bfd86065a5b5839def461fdc05b5505707f84559593c9e46f9dc0ffd8799fd8799fd8799f581c049f5171ace4a410fc97f3c5de45d19ef8ee62bfdf56658f51cae9efffffffff1a04618560ffff581c049f5171ace4a410fc97f3c5de45d19ef8ee62bfdf56658f51cae9efff",
    json: {
      payouts: [
        {
          address:
            "addr1q8fzhlvxqed9kkpemm6xrlwqtd2s2urls32ety7fu3hemsqynaghrt8y5sg0e9lnch0yt5v7lrhx907l2ejc75w2a8hswqp5va",
          amount_lovelace: "73500000",
        },
      ],
      owner: "049f5171ace4a410fc97f3c5de45d19ef8ee62bfdf56658f51cae9ef",
    },
  },
  rawAddressDatum: {
    blueprint: saleJson,
    type: "datum",
    validatorIdx: 0,
    hex: "d8799f9fd8799fd8799fd8799f581c93bff714170edf8b343bc038e23ffec84998f5948ed99d1de27e474affd8799fd8799fd8799f581c8d3e8963297d9dbf64dfbc1c1f02b74ed005eff017c4266001bdbb93ffffffff1a016caf60ffd8799fd8799fd8799f581c79cb613c3ca33e55413c1c2f1af6d71cda260eadc86d71978600787affd8799fd8799fd8799f581ce11c04fa7f2de7607f228e2a04862e8765b6a87d58db61dd5ff7620affffffff1a1a7f2460ffff581c79cb613c3ca33e55413c1c2f1af6d71cda260eadc86d71978600787aff",
    addressFormat: "raw",
    json: {
      payouts: [
        {
          address: {
            payment_credential: {
              [variantDiscriminant]: "VerificationKeyCredential",
              [discriminatedDataKey]: "93bff714170edf8b343bc038e23ffec84998f5948ed99d1de27e474a",
            },
            stake_credential: {
              [variantDiscriminant]: "VerificationKeyCredential",
              [discriminatedDataKey]: "8d3e8963297d9dbf64dfbc1c1f02b74ed005eff017c4266001bdbb93",
            },
          },
          amount_lovelace: "23900000",
        },
        {
          address: {
            payment_credential: {
              [variantDiscriminant]: "VerificationKeyCredential",
              [discriminatedDataKey]: "79cb613c3ca33e55413c1c2f1af6d71cda260eadc86d71978600787a",
            },
            stake_credential: {
              [variantDiscriminant]: "VerificationKeyCredential",
              [discriminatedDataKey]: "e11c04fa7f2de7607f228e2a04862e8765b6a87d58db61dd5ff7620a",
            },
          },
          amount_lovelace: "444540000",
        },
      ],
      owner: "79cb613c3ca33e55413c1c2f1af6d71cda260eadc86d71978600787a",
    },
  },
  optionalFieldDatum: {
    blueprint: saleJson,
    type: "datum",
    validatorIdx: 1,
    hex: "d8799fd8799fd8799fd8799f581c9460101e8c432812524a502f7b1eb49d07e613f367ef2d493c9d123affd8799fd8799fd8799f581cc7ca8c5aaaa0ad1264357eca320c6f9d93e420b71e1d85ad68f5b321ffffffff1b000000012a05f200d87a80ffff",
    addressFormat: "raw",
    json: {
      owner: {
        payment_credential: {
          [variantDiscriminant]: "VerificationKeyCredential",
          [discriminatedDataKey]: "9460101e8c432812524a502f7b1eb49d07e613f367ef2d493c9d123a",
        },
        stake_credential: {
          [variantDiscriminant]: "VerificationKeyCredential",
          [discriminatedDataKey]: "c7ca8c5aaaa0ad1264357eca320c6f9d93e420b71e1d85ad68f5b321",
        },
      },
      requested_lovelace: "5000000000",
      private_listing: undefined,
    },
  },
  redeemer: {
    blueprint: saleJson,
    type: "redeemer",
    validatorIdx: 0,
    hex: "d8799f00ff",
    addressFormat: "raw",
    json: { payout_outputs_offset: "0" },
  },
} satisfies Record<
  string,
  {
    blueprint: unknown;
    validatorIdx: number;
    type: "datum" | "redeemer";
    hex: string;
    json: unknown;
    addressFormat?: "raw";
  }
>;

const testCases = allTestCases;

for (const [name, testCase] of entries(testCases)) {
  test(`Parse ${name}`, () => {
    const blueprint = plutusBlueprintSchema.parse(testCase.blueprint);
    const definitions = blueprint.definitions;
    const schema = blueprint.validators[testCase.validatorIdx]?.[testCase.type]?.schema;
    assert(schema);
    const parsed = parseData(PlutusData.from_hex(testCase.hex), schema, {
      ...testCase,
      network: "mainnet",
      definitions,
    });
    expect(parsed).toStrictEqual(testCase.json);
  });
  test(`Serialize ${name}`, () => {
    const blueprint = plutusBlueprintSchema.parse(testCase.blueprint);
    const definitions = blueprint.definitions;
    const schema = blueprint.validators[testCase.validatorIdx]?.[testCase.type]?.schema;
    assert(schema);
    const serialized = serializeData(testCase.json, schema, {
      network: "mainnet",
      definitions,
    });
    expect(serialized).not.toBeInstanceOf(Error);
    assert(isOk(serialized));
    expect(serialized.to_hex()).toStrictEqual(testCase.hex);
  });
}
