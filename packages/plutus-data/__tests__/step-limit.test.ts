import { PlutusData } from "@ada-anvil/csl";
import { isErr, isOk } from "trynot";
import { describe, expect, it } from "vitest";
import { type Data, blueprintToJsonSchema, parseData, serializeData } from "../src";

const nestedDefinitions: Record<string, Data> = { level40: { dataType: "bytes" } };
for (let level = 0; level < 40; level++) {
  const next: Data = { $ref: `#/definitions/level${level + 1}` };
  nestedDefinitions[`level${level}`] = { anyOf: [next, next] };
}
const nestedSchema: Data = { $ref: "#/definitions/level0" };
const opts = { network: "preprod" as const, definitions: nestedDefinitions };

describe("step limit", () => {
  it("should stop serializeData on nested options", () => {
    const serialized = serializeData(1, nestedSchema, opts);
    expect(isErr(serialized) && serialized.json).toEqual({
      message: "Data or schema is too complex",
    });
  });

  it("should stop parseData on nested options", () => {
    const parsed = parseData(PlutusData.from_hex("01"), nestedSchema, opts);
    expect(isErr(parsed) && parsed.message).toBe("Data or schema is too complex");
  });

  it("should stop blueprintToJsonSchema on nested options", () => {
    const blueprint = {
      preamble: { title: "anvil/test", version: "0.0.0" },
      validators: [
        { title: "test", purpose: "spend" as const, hash: "", redeemer: { schema: nestedSchema } },
      ],
      definitions: nestedDefinitions,
    };
    expect(() => blueprintToJsonSchema(blueprint)).toThrow("Schema is too complex");
  });

  it("should not accept data because the limit was reached in a not condition", () => {
    const schema: Data = { not: nestedSchema };
    expect(isErr(serializeData(1, schema, opts))).toBe(true);
    expect(isErr(parseData(PlutusData.from_hex("01"), schema, opts))).toBe(true);
  });

  it("should return an error for a definition that references itself", () => {
    const definitions: Record<string, Data> = { loop: { $ref: "#/definitions/loop" } };
    const loopOpts = { network: "preprod" as const, definitions };
    expect(isErr(serializeData(1, { $ref: "#/definitions/loop" }, loopOpts))).toBe(true);
    expect(
      isErr(parseData(PlutusData.from_hex("01"), { $ref: "#/definitions/loop" }, loopOpts)),
    ).toBe(true);
  });

  it("should accept a datum as large as a transaction allows", () => {
    const credentials = Array(450).fill({ __variant: "Script", __data: "00".repeat(28) });
    const schema: Data = {
      dataType: "list",
      items: {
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
    };
    const serialized = serializeData(credentials, schema, opts);
    expect(isOk(serialized) && isOk(parseData(serialized, schema, opts))).toBe(true);
  });
});
