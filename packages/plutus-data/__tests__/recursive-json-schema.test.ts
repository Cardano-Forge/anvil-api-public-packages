import { expect, test } from "vitest";
import { plutusBlueprintSchema } from "../src";
import { blueprintToJsonSchema } from "../src/blueprint-to-json-schema";

const recursiveBlueprint = {
  preamble: { title: "recursive", version: "0.0.1", plutusVersion: "v3" },
  validators: [
    {
      title: "multisig.multisig.spend",
      datum: {
        title: "next",
        schema: { $ref: "#/definitions/Option<multisig~1MultisigScript>" },
      },
      redeemer: {
        title: "script",
        schema: { $ref: "#/definitions/multisig~1MultisigScript" },
      },
      compiledCode: "58010100",
      hash: "00000000000000000000000000000000000000000000000000000000",
    },
  ],
  definitions: {
    ByteArray: { dataType: "bytes" },
    Int: { dataType: "integer" },
    "List<multisig/MultisigScript>": {
      dataType: "list",
      items: { $ref: "#/definitions/multisig~1MultisigScript" },
    },
    "Option<multisig/MultisigScript>": {
      title: "Option",
      anyOf: [
        {
          title: "Some",
          dataType: "constructor",
          index: 0,
          fields: [{ $ref: "#/definitions/multisig~1MultisigScript" }],
        },
        { title: "None", dataType: "constructor", index: 1, fields: [] },
      ],
    },
    "multisig/MultisigScript": {
      title: "MultisigScript",
      anyOf: [
        {
          title: "Signature",
          dataType: "constructor",
          index: 0,
          fields: [{ title: "key_hash", $ref: "#/definitions/ByteArray" }],
        },
        {
          title: "AtLeast",
          dataType: "constructor",
          index: 1,
          fields: [
            { title: "required", $ref: "#/definitions/Int" },
            { title: "scripts", $ref: "#/definitions/List<multisig~1MultisigScript>" },
          ],
        },
      ],
    },
  },
};

test("json schema generation with recursive definitions", () => {
  const blueprint = plutusBlueprintSchema.parse(recursiveBlueprint);
  const jsonSchema = blueprintToJsonSchema(blueprint, { propertyKeyFormat: "camelCase" });

  const multisigRef = { $ref: "#/$defs/multisig~1MultisigScript" };
  expect(jsonSchema.$defs).toStrictEqual({
    "multisig/MultisigScript": {
      anyOf: [
        {
          type: "object",
          additionalProperties: false,
          required: ["keyHash"],
          properties: { keyHash: { type: "string" } },
        },
        {
          type: "object",
          additionalProperties: false,
          required: ["required", "scripts"],
          properties: {
            required: { type: "number" },
            scripts: { type: "array", items: multisigRef },
          },
        },
      ],
    },
  });
  const spendSchema = jsonSchema.properties.multisig.properties.spend as { properties: unknown };
  expect(spendSchema.properties).toStrictEqual({
    redeemer: { title: "script", description: undefined, ...multisigRef },
    datum: { title: "next", description: undefined, ...multisigRef },
  });
});
