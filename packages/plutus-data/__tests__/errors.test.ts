import { isOk } from "trynot";
import { assert, test } from "vitest";
import { type Data, type ParseDataOpts, serializeData } from "../src";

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
      { title: "age", dataType: "integer" },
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
} satisfies Record<string, Data>;

const shape: Data = { anyOf: [{ $ref: "#/definitions/user" }] };

const opts: ParseDataOpts = {
  network: "mainnet",
  definitions,
};

test("passing", () => {
  const data = {
    name: "johnny",
    age: 30,
    parents: {
      mother: { name: "joan", age: 55 },
      father: { name: "john", age: 60 },
    },
    pets: ["guy"],
  };
  const ser = serializeData(data, shape, opts);
  assert(isOk(ser));
});
