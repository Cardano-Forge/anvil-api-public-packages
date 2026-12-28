import { serializeData } from "@ada-anvil/plutus-data";
import { type Network, type OutputRef, parseOutputRef } from "@ada-anvil/utils";
import { assert, isErr, unwrap } from "trynot";
import { describe, expect, it } from "vitest";
import { cip113Definitions } from "../src/cip113-definitions";
import { createIndexGetter } from "../src/index-getter";
import { type Redeemer, serializeRedeemer } from "../src/redeemer";

const network: Network = "preprod";
const registryNodeRef: OutputRef = `${"b".repeat(64)}#0`;
const otherRef: OutputRef = `${"a".repeat(64)}#1`;

const shape = {
  schema: { $ref: "#/definitions/types~1TransferRedeemer" },
  definitions: cip113Definitions,
};

const redeemer: Redeemer = {
  value: {
    proofs: [
      {
        __variant: "TokenExists",
        __data: { node_idx: { $index: { referenceInput: parseOutputRef(registryNodeRef) } } },
      },
    ],
  },
  shape,
};

const getIndex = createIndexGetter({
  referenceInputs: [registryNodeRef, otherRef],
  withdrawals: [],
  redeemerCounts: { spend: 0, mint: 0, cert: 0 },
});

describe("serializeRedeemer", () => {
  it("should resolve the index placeholders, then serialize with the shape", () => {
    const expected = unwrap(
      serializeData(
        { proofs: [{ __variant: "TokenExists", __data: { node_idx: 1 } }] },
        shape.schema,
        { definitions: shape.definitions, network },
      ),
    ).to_hex();
    expect(unwrap(serializeRedeemer(redeemer, { getIndex, network }))).toBe(expected);
  });

  it("should fail when a placeholder target is not in the transaction", () => {
    const result = serializeRedeemer(redeemer, {
      getIndex: createIndexGetter({
        referenceInputs: [otherRef],
        withdrawals: [],
        redeemerCounts: { spend: 0, mint: 0, cert: 0 },
      }),
      network,
    });
    assert(isErr(result));
    expect(result.message).toContain("Failed to serialize the redeemer");
  });
});
