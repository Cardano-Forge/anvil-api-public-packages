import { assert, describe, expect, it } from "vitest";

import { PlutusData } from "@ada-anvil/csl";
import type { Network } from "@ada-anvil/utils";
import { unwrap } from "trynot";
import { parseData, plutusBlueprintSchema, serializeData } from "../src";
import type { Data } from "../src";
import plutusJson from "./data/sink.plutus.json";

const network: Network = "mainnet";

const expected =
  "d8799f034568656c6c6fd8799f03ff486120737472696e67d87a809f446a616e65181effa544616e6e610c46726f626572740b45636c6172610a456461766964094677616c746572089f03487369626c696e6773d87980ffd87b80d87980d8799f496d7920736563726574d87a80d8799fd8799fd8799f581cd22bfd86065a5b5839def461fdc05b5505707f84559593c9e46f9dc0ffd8799fd8799fd8799f581c049f5171ace4a410fc97f3c5de45d19ef8ee62bfdf56658f51cae9efffffffffffffa242616c182844726f73651829d8799f446a616e65ffd87a9f446a6f686effff";

const blueprint = plutusBlueprintSchema.safeParse(plutusJson);

describe("kitchen sink", () => {
  assert(blueprint.success);

  const datum = unwrap(
    serializeData(
      {
        secret: Buffer.from("my secret", "utf8").toString("hex"),
        thief: undefined,
        owner:
          "addr1q8fzhlvxqed9kkpemm6xrlwqtd2s2urls32ety7fu3hemsqynaghrt8y5sg0e9lnch0yt5v7lrhx907l2ejc75w2a8hswqp5va",
      },
      blueprint.data.validators[0].datum?.schema as Data,
      { network, definitions: blueprint.data.definitions },
    ),
  ).to_hex();

  const data = {
    int: "3",
    word: Buffer.from("hello", "utf8").toString("hex"),
    optional_quantity: "3",
    str: "a string",
    answer: true,
    person: ["jane", "30"],
    siblings: [
      ["anna", "12"],
      ["robert", "11"],
      ["clara", "10"],
      ["david", "9"],
      ["walter", "8"],
    ],
    tuple: ["3", "siblings", false],
    order: "Greater",
    void: undefined,
    anything: datum,
    parents: [
      ["al", "40"],
      ["rose", "41"],
    ],
    logged_in: {
      __variant: "LoggedIn",
      username: "jane",
    },
    guest: {
      __variant: "Guest",
      username: "john",
    },
  };

  const res = unwrap(
    serializeData(data, blueprint.data.validators[0].redeemer.schema, {
      network,
      definitions: blueprint.data.definitions,
    }),
  );

  const serialized = res.to_hex();

  it("serialize", () => {
    expect(serialized).toBe(expected);
  });

  it("should serialize an empty object as void", () => {
    const serializedWithEmptyVoid = unwrap(
      serializeData({ ...data, void: {} }, blueprint.data.validators[0].redeemer.schema, {
        network,
        definitions: blueprint.data.definitions,
      }),
    ).to_hex();

    expect(serializedWithEmptyVoid).toBe(expected);
  });

  it("parse", () => {
    const parsed = unwrap(
      parseData(PlutusData.from_hex(serialized), blueprint.data.validators[0].redeemer.schema, {
        network,
        definitions: blueprint.data.definitions,
      }),
    );

    expect(parsed).toStrictEqual(data);
  });
});
