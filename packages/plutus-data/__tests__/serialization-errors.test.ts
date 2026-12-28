import { isErr, isOk } from "trynot";
import { assert, expect, test } from "vitest";
import { type Data, type ParseDataOpts, serializeData } from "../src";

test("passing", () => {
  const data = {
    name: "johnny",
    age: 30,
    parents: { mother: { name: "joan", age: 55 }, father: { name: "john", age: 60 } },
    pets: ["guy"],
  };
  const ser = serializeData(data, shape, opts);
  assert(isOk(ser));
});

test("wrong type", () => {
  const data = { name: [], age: 30 };
  const ser = serializeData(data, shape, opts);
  assert(isErr(ser));
  expect(ser.json).toStrictEqual({
    name: {
      expected: "string",
      received: "object",
    },
  });
});

test("missing property", () => {
  const data = {};
  const ser = serializeData(data, shape, opts);
  assert(isErr(ser));
  expect(ser.json).toStrictEqual({
    name: {
      expected: "string",
      received: "undefined",
    },
  });
});

test("invalid address", () => {
  const data = { name: "johnny", age: 30, address: "arst" };
  const ser = serializeData(data, shape, opts);
  assert(isErr(ser));
  expect(ser.json).toStrictEqual({
    address: {
      message: "Invalid address",
      reason: "Unparsable address: arst > unreachable",
    },
  });
});

test("map error", () => {
  const data = { name: "johnny", age: 30, map: [["a", {}]] };
  const ser = serializeData(data, shape, opts);
  assert(isErr(ser));
  expect(ser.json).toStrictEqual({
    map: {
      0: {
        value: {
          expected: "string",
          received: "object",
        },
      },
    },
  });
});

test("variant error", () => {
  const data = {
    name: "johnny",
    partner: { name: "jonny" },
  };
  const ser = serializeData(data, shape, opts);
  assert(isErr(ser));
  assert("partner" in ser.json);
  assert("message" in ser.json.partner);
  assert(typeof ser.json.partner.message === "string");
  assert(ser.json.partner.message.startsWith("Data matches more than one variant"));
});

function option(title: string, some: Data): Data {
  return {
    title,
    anyOf: [
      {
        title: "Some",
        description: "An optional value.",
        dataType: "constructor",
        index: 0,
        fields: [some],
      },
      {
        title: "None",
        description: "Nothing.",
        dataType: "constructor",
        index: 1,
        fields: [],
      },
    ],
  };
}

const definitions = {
  user: {
    title: "user",
    dataType: "constructor",
    index: 0,
    fields: [
      { title: "name", dataType: "#string" },
      option("age", { dataType: "integer" }),
      option("partner", {
        anyOf: [
          {
            title: "male",
            dataType: "constructor",
            index: 0,
            fields: [{ dataType: "#string", title: "name" }],
          },
          {
            title: "female",
            dataType: "constructor",
            index: 1,
            fields: [{ dataType: "#string", title: "name" }],
          },
        ],
      }),
      option("map", {
        dataType: "map",
        keys: { dataType: "#string" },
        values: { dataType: "#string" },
      }),
      option("address", { $ref: "#/definitions/address" }),
      option("parents", {
        dataType: "constructor",
        index: 0,
        fields: [
          { title: "mother", $ref: "#/definitions/user" },
          { title: "father", $ref: "#/definitions/user" },
        ],
      }),
      option("pets", {
        dataType: "list",
        items: { dataType: "#string" },
      }),
    ],
  },
  address: {
    title: "Address",
    dataType: "constructor",
    index: 0,
    fields: [
      {
        title: "payment_credential",
        $ref: "#/definitions/credential",
      },
      option("stake_credential", {
        $ref: "#/definitions/credential",
      }),
    ],
  },
  credential: {
    title: "Credential",
    anyOf: [
      {
        title: "VerificationKey",
        dataType: "constructor",
        index: 0,
        fields: [{ dataType: "bytes" }],
      },
      {
        title: "Script",
        dataType: "constructor",
        index: 1,
        fields: [{ dataType: "bytes" }],
      },
    ],
  },
} satisfies Record<string, Data>;

const shape: Data = { anyOf: [{ $ref: "#/definitions/user" }] };

const opts: ParseDataOpts = {
  network: "mainnet",
  definitions,
};
