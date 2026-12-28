import { expect, test } from "vitest";
import { plutusBlueprintSchema } from "../src";
import { blueprintToJsonSchema } from "../src/blueprint-to-json-schema";
import plutusJson from "./data/sink.plutus.json";

test("json schema generation", () => {
  const blueprint = plutusBlueprintSchema.parse(plutusJson);
  const jsonSchema = blueprintToJsonSchema(blueprint, { propertyKeyFormat: "camelCase" });
  expect(jsonSchema).toStrictEqual(expected);
});

const expected = {
  $schema: "https://json-schema.org/draft/2019-09/schema",
  title: "anvil/magic",
  description: "Aiken contracts for project 'anvil/magic'",
  type: "object",
  additionalProperties: false,
  required: ["word"],
  properties: {
    word: {
      type: "object",
      additionalProperties: false,
      description: undefined,
      required: ["spend", "else"],
      properties: {
        spend: {
          type: "object",
          additionalProperties: false,
          required: ["redeemer", "datum"],
          properties: {
            redeemer: {
              title: "redeemer",
              type: "object",
              additionalProperties: false,
              description: undefined,
              required: [
                "int",
                "word",
                "str",
                "answer",
                "person",
                "siblings",
                "tuple",
                "order",
                "void",
                "anything",
                "parents",
                "loggedIn",
                "guest",
              ],
              properties: {
                int: { type: "number" },
                word: { type: "string" },
                optionalQuantity: { type: "number" },
                str: { type: "string" },
                answer: { type: "boolean" },
                person: {
                  type: "array",
                  items: [{ type: "string" }, { type: "number" }],
                  minItems: 2,
                  maxItems: 2,
                },
                siblings: {
                  type: "array",
                  items: {
                    type: "array",
                    items: [{ type: "string" }, { type: "number" }],
                    additionalItems: { type: "number" },
                    minItems: 2,
                  },
                },
                tuple: {
                  type: "array",
                  items: [{ type: "number" }, { type: "string" }, { type: "boolean" }],
                  minItems: 3,
                  maxItems: 3,
                },
                order: {
                  anyOf: [
                    { type: "string", enum: ["Less"] },
                    { type: "string", enum: ["Equal"] },
                    { type: "string", enum: ["Greater"] },
                  ],
                },
                void: { type: "null" },
                anything: {},
                parents: {
                  type: "array",
                  items: {
                    type: "array",
                    items: [{ type: "string" }, { type: "number" }],
                    additionalItems: { type: "number" },
                    minItems: 2,
                  },
                },
                loggedIn: {
                  type: "object",
                  additionalProperties: false,
                  required: ["__variant", "__data"],
                  properties: {
                    __variant: { type: "string", enum: ["LoggedIn", "Guest"] },
                    __data: {
                      type: "object",
                      additionalProperties: false,
                      required: ["username"],
                      properties: { username: { type: "string" } },
                    },
                  },
                },
                guest: {
                  type: "object",
                  additionalProperties: false,
                  required: ["__variant", "__data"],
                  properties: {
                    __variant: { type: "string", enum: ["LoggedIn", "Guest"] },
                    __data: {
                      type: "object",
                      additionalProperties: false,
                      required: ["username"],
                      properties: { username: { type: "string" } },
                    },
                  },
                },
              },
            },
            datum: {
              title: "datum",
              type: "object",
              additionalProperties: false,
              description: undefined,
              required: ["secret"],
              properties: {
                secret: { type: "string" },
                thief: { type: "string" },
                owner: {
                  anyOf: [
                    { type: "string", description: "Bech 32 encoded address" },
                    {
                      type: "object",
                      additionalProperties: false,
                      required: ["paymentCredential"],
                      properties: {
                        paymentCredential: {
                          type: "object",
                          additionalProperties: false,
                          required: ["__variant", "__data"],
                          properties: {
                            __variant: {
                              type: "string",
                              enum: ["VerificationKey", "Script"],
                            },
                            __data: { type: "string" },
                          },
                        },
                        stakeCredential: {
                          anyOf: [
                            {
                              type: "object",
                              additionalProperties: false,
                              required: ["__variant", "__data"],
                              properties: {
                                __variant: {
                                  type: "string",
                                  enum: ["VerificationKey", "Script"],
                                },
                                __data: { type: "string" },
                              },
                            },
                            {
                              type: "object",
                              additionalProperties: false,
                              required: ["slotNumber", "transactionIndex", "certificateIndex"],
                              properties: {
                                slotNumber: { type: "number" },
                                transactionIndex: { type: "number" },
                                certificateIndex: { type: "number" },
                              },
                            },
                          ],
                        },
                      },
                    },
                  ],
                },
              },
            },
          },
        },
        else: {
          type: "object",
          additionalProperties: false,
          required: ["redeemer"],
          properties: {
            redeemer: {
              title: undefined,
              description: undefined,
            },
          },
        },
      },
    },
  },
};
