import {
  BaseAddress,
  Credential,
  Ed25519KeyHash,
  EnterpriseAddress,
  PlutusData,
  ScriptHash,
} from "@ada-anvil/csl";
import { isErr, unwrap } from "trynot";
import { describe, expect, it } from "vitest";
import { type Data, type ParseDataOpts, parseData, serializeData } from "../src";

const keyHash = "a1".repeat(28);
const scriptHash = "c0".repeat(28);

const definitions = {
  credential: {
    title: "Credential",
    anyOf: [
      {
        title: "VerificationKey",
        dataType: "constructor",
        index: 0,
        fields: [{ dataType: "bytes" }],
      },
      { title: "Script", dataType: "constructor", index: 1, fields: [{ dataType: "bytes" }] },
    ],
  },
  address: {
    title: "Address",
    dataType: "constructor",
    index: 0,
    fields: [
      { title: "payment_credential", $ref: "#/definitions/credential" },
      {
        title: "stake_credential",
        anyOf: [
          {
            title: "Some",
            dataType: "constructor",
            index: 0,
            fields: [{ $ref: "#/definitions/credential" }],
          },
          { title: "None", dataType: "constructor", index: 1, fields: [] },
        ],
      },
    ],
  },
} satisfies Record<string, Data>;

const opts: ParseDataOpts = { network: "mainnet", definitions };

const integerAndBytesListHex = "820141ab";

const optionalIntegerShape: Data = {
  anyOf: [
    { title: "Some", dataType: "constructor", index: 0, fields: [{ dataType: "integer" }] },
    { title: "None", dataType: "constructor", index: 1, fields: [] },
  ],
};

const boolShape: Data = {
  anyOf: [
    { title: "False", dataType: "constructor", index: 0, fields: [] },
    { title: "True", dataType: "constructor", index: 1, fields: [] },
  ],
};

const sameFieldsVariantShape: Data = {
  anyOf: [
    {
      title: "A",
      dataType: "constructor",
      index: 0,
      fields: [{ title: "index", dataType: "integer" }],
    },
    {
      title: "B",
      dataType: "constructor",
      index: 1,
      fields: [{ title: "index", dataType: "integer" }],
    },
  ],
};

const distinctFieldsVariantShape: Data = {
  anyOf: [
    {
      title: "A",
      dataType: "constructor",
      index: 0,
      fields: [{ title: "index", dataType: "integer" }],
    },
    {
      title: "B",
      dataType: "constructor",
      index: 1,
      fields: [{ title: "output_index", dataType: "integer" }],
    },
  ],
};

const integerListShape: Data = { dataType: "list", items: { dataType: "integer" } };

const baseAddress = BaseAddress.new(
  1,
  Credential.from_keyhash(Ed25519KeyHash.from_hex(keyHash)),
  Credential.from_scripthash(ScriptHash.from_hex(scriptHash)),
)
  .to_address()
  .to_bech32();

const enterpriseAddress = EnterpriseAddress.new(
  1,
  Credential.from_keyhash(Ed25519KeyHash.from_hex(keyHash)),
)
  .to_address()
  .to_bech32();

const roundTripCases: { name: string; shape: Data; json: unknown; parsed: unknown }[] = [
  { name: "an option with a value", shape: optionalIntegerShape, json: 5, parsed: "5" },
  {
    name: "an option without a value",
    shape: optionalIntegerShape,
    json: undefined,
    parsed: undefined,
  },
  { name: "a true bool", shape: boolShape, json: true, parsed: true },
  { name: "a false bool", shape: boolShape, json: false, parsed: false },
  {
    name: "a map with a duplicate key",
    shape: { dataType: "map", keys: { dataType: "#string" }, values: { dataType: "#string" } },
    json: [["a", "x", "y"]],
    parsed: [["a", "x", "y"]],
  },
  {
    name: "an object variant that one shape accepts",
    shape: distinctFieldsVariantShape,
    json: { output_index: 1 },
    parsed: { output_index: "1" },
  },
  {
    name: "an object variant that two shapes accept",
    shape: sameFieldsVariantShape,
    json: { __variant: "B", __data: { index: 1 } },
    parsed: { __variant: "B", index: "1" },
  },
  {
    name: "a non-object variant that two shapes accept",
    shape: { $ref: "#/definitions/credential" },
    json: { __variant: "Script", __data: scriptHash },
    parsed: { __variant: "Script", __data: scriptHash },
  },
  {
    name: "a constructor with a titled and an untitled field",
    shape: {
      dataType: "constructor",
      index: 0,
      fields: [{ title: "name", dataType: "#string" }, { dataType: "integer" }],
    },
    json: { name: "jane", __wrapper: 1 },
    parsed: { name: "jane", __wrapper: "1" },
  },
  {
    name: "a constructor with one untitled field",
    shape: { dataType: "constructor", index: 0, fields: [{ dataType: "integer" }] },
    json: 7,
    parsed: "7",
  },
  {
    name: "a constructor with untitled fields",
    shape: {
      dataType: "constructor",
      index: 0,
      fields: [{ dataType: "integer" }, { dataType: "#string" }],
    },
    json: [1, "a"],
    parsed: ["1", "a"],
  },
  {
    name: "a oneOf shape",
    shape: { oneOf: [{ dataType: "integer" }, integerListShape] },
    json: 1,
    parsed: "1",
  },
  {
    name: "an allOf shape",
    shape: { allOf: [{ dataType: "integer" }, { dataType: "integer" }] },
    json: 1,
    parsed: "1",
  },
  {
    name: "a shape with a not condition",
    shape: { dataType: "integer", not: integerListShape },
    json: 1,
    parsed: "1",
  },
  {
    name: "a base address",
    shape: { $ref: "#/definitions/address" },
    json: baseAddress,
    parsed: baseAddress,
  },
  {
    name: "an enterprise address",
    shape: { $ref: "#/definitions/address" },
    json: enterpriseAddress,
    parsed: enterpriseAddress,
  },
];

describe("parseData", () => {
  it("should return an error when a list item does not match its shape", () => {
    const parsed = parseData(
      PlutusData.from_hex(integerAndBytesListHex),
      { dataType: "list", items: { dataType: "integer" } },
      opts,
    );
    expect(isErr(parsed)).toBe(true);
  });

  it("should return an error when a pair element does not match its shape", () => {
    const parsed = parseData(
      PlutusData.from_hex(integerAndBytesListHex),
      { dataType: "#pair", left: { dataType: "integer" }, right: { dataType: "integer" } },
      opts,
    );
    expect(isErr(parsed)).toBe(true);
  });

  it.each(roundTripCases)("should round trip $name", (roundTripCase) => {
    const serialized = unwrap(serializeData(roundTripCase.json, roundTripCase.shape, opts));

    const parsed = unwrap(parseData(serialized, roundTripCase.shape, opts));
    expect(parsed).toStrictEqual(roundTripCase.parsed);

    expect(unwrap(serializeData(parsed, roundTripCase.shape, opts)).to_hex()).toBe(
      serialized.to_hex(),
    );
  });

  it("should serialize a flat and a wrapped object variant to the same data", () => {
    const flat = unwrap(serializeData({ __variant: "B", index: 1 }, sameFieldsVariantShape, opts));
    const wrapped = unwrap(
      serializeData({ __variant: "B", __data: { index: 1 } }, sameFieldsVariantShape, opts),
    );

    expect(flat.to_hex()).toBe(wrapped.to_hex());
  });

  it("should round trip raw credentials when the address format is raw", () => {
    const shape: Data = { $ref: "#/definitions/address" };
    const serialized = unwrap(serializeData(baseAddress, shape, opts));

    const parsed = unwrap(parseData(serialized, shape, { ...opts, addressFormat: "raw" }));
    expect(parsed).toStrictEqual({
      payment_credential: { __variant: "VerificationKey", __data: keyHash },
      stake_credential: { __variant: "Script", __data: scriptHash },
    });

    expect(unwrap(serializeData(parsed, shape, opts)).to_hex()).toBe(serialized.to_hex());
  });

  it("should return an error when data matches the not condition", () => {
    const shape: Data = { dataType: "integer", not: { dataType: "integer" } };

    expect(isErr(serializeData(1, shape, opts))).toBe(true);
    expect(isErr(parseData(PlutusData.from_hex("01"), shape, opts))).toBe(true);
  });
});
