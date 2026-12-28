import { isOk } from "trynot";
import { assert, describe, expect, it } from "vitest";
import { simpleScriptJsonToCsl } from "../src/parse-policy-script";

describe("Parse Policy Script", () => {
  it("After OR Signature", () => {
    const value = simpleScriptJsonToCsl({
      type: "any",
      scripts: [
        { type: "after", slot: 10_000 },
        { type: "sig", keyHash: "008b47844d92812fc30d1f0ac9b6fbf38778ccba9db8312ad9079079" },
      ],
    });
    assert(isOk(value));
    expect(JSON.parse(value.to_json())).toStrictEqual({
      ScriptAny: {
        native_scripts: [
          {
            TimelockStart: {
              slot: "10000",
            },
          },
          {
            ScriptPubkey: {
              addr_keyhash: "008b47844d92812fc30d1f0ac9b6fbf38778ccba9db8312ad9079079",
            },
          },
        ],
      },
    });
  });

  it("After AND Signature", () => {
    const value = simpleScriptJsonToCsl({
      type: "all",
      scripts: [
        { type: "after", slot: 10_000 },
        { type: "sig", keyHash: "008b47844d92812fc30d1f0ac9b6fbf38778ccba9db8312ad9079079" },
      ],
    });
    assert(isOk(value));
    expect(JSON.parse(value.to_json())).toStrictEqual({
      ScriptAll: {
        native_scripts: [
          {
            TimelockStart: {
              slot: "10000",
            },
          },
          {
            ScriptPubkey: {
              addr_keyhash: "008b47844d92812fc30d1f0ac9b6fbf38778ccba9db8312ad9079079",
            },
          },
        ],
      },
    });
  });

  it("Signature only", () => {
    const value = simpleScriptJsonToCsl({
      type: "sig",
      keyHash: "008b47844d92812fc30d1f0ac9b6fbf38778ccba9db8312ad9079079",
    });
    assert(isOk(value));
    expect(JSON.parse(value.to_json())).toStrictEqual({
      ScriptPubkey: {
        addr_keyhash: "008b47844d92812fc30d1f0ac9b6fbf38778ccba9db8312ad9079079",
      },
    });
  });
});
