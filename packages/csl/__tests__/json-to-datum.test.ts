import { isOk } from "trynot";
import { assert, describe, expect, it } from "vitest";
import { datumHexToJson } from "../src/datum-hex-to-json";
import { jsonToDatum } from "../src/json-to-datum";

describe("JSON to Datum", () => {
  it("dummy datum", () => {
    const value = jsonToDatum({ "who am i ?": "418" });

    assert(isOk(value));

    expect(value.to_hex()).toStrictEqual("d8799fa14a77686f20616d2069203f4334313801ff");

    expect(datumHexToJson(value.to_hex())).toStrictEqual({
      extra: undefined,
      metadata: {
        "who am i ?": "418",
      },
    });
  });
});
