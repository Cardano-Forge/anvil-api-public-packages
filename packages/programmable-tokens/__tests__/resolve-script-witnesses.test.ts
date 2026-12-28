import type { Network, OutputRef } from "@ada-anvil/utils";
import { assert, isErr, unwrap } from "trynot";
import { describe, expect, it, vi } from "vitest";
import type { Redeemer } from "../src/redeemer";
import { resolveScriptWitnesses } from "../src/resolve-script-witnesses";
import type { ProgrammableAction } from "../src/resolve-transfer-action";
import { substdDefinitions } from "../src/substd-definitions";

const network: Network = "preprod";

const withdrawalHash = "51".repeat(28);
const policyId = "52".repeat(28);
const ownerHash = "01".repeat(28);
const nodeRef: OutputRef = `${"bb".repeat(32)}#0`;
const scriptRef: OutputRef = `${"aa".repeat(32)}#0`;
const callerRef: OutputRef = `${"a0".repeat(32)}#0`;

const dataProvider = {
  fetchScripts: vi.fn(async (queries: { hash: string }[]) =>
    queries.map((query) => {
      if (query.hash === withdrawalHash) return { ref: scriptRef };
      return { code: "4e4d01000033222220051200120011" };
    }),
  ),
};

function buildIndexRedeemer(value: Redeemer["value"]): Redeemer {
  return {
    value,
    shape: { schema: { $ref: "#/definitions/Int" }, definitions: substdDefinitions },
  };
}

const action: ProgrammableAction = {
  spends: [],
  withdrawals: [
    {
      hash: withdrawalHash,
      redeemer: buildIndexRedeemer({ $index: { redeemer: { withdrawal: withdrawalHash } } }),
    },
  ],
  mints: [
    {
      policyId,
      redeemer: buildIndexRedeemer({
        $index: { referenceInput: { txHash: "bb".repeat(32), index: 0 } },
      }),
    },
  ],
  outputs: [],
  referenceInputs: [nodeRef],
  authorizers: [{ type: "key", hash: "03".repeat(28) }],
};

describe("resolveScriptWitnesses", () => {
  it("should resolve the scripts and serialize the redeemers", async () => {
    const resolvedAction = unwrap(
      await resolveScriptWitnesses({ action }, { network, dataProvider }),
    );

    expect(resolvedAction.withdrawals).toStrictEqual([
      { hash: withdrawalHash, redeemerHex: "01", scriptSource: { ref: scriptRef } },
    ]);
    // The reference script UTxO sorts before the node
    expect(resolvedAction.mints).toStrictEqual([
      { policyId, redeemerHex: "01", scriptSource: { code: "4e4d01000033222220051200120011" } },
    ]);
  });

  it("should keep the other fields of the action", async () => {
    const outputs = [{ address: "addr_test1", value: { lovelace: 0n, assets: [] } }];
    const resolvedAction = unwrap(
      await resolveScriptWitnesses(
        { action: { ...action, outputs, maxValidUntil: 1 } },
        { network, dataProvider },
      ),
    );

    expect(resolvedAction).toMatchObject({
      outputs,
      maxValidUntil: 1,
      referenceInputs: action.referenceInputs,
      authorizers: action.authorizers,
    });
  });

  it("should count what the caller adds to the transaction", async () => {
    const resolvedAction = unwrap(
      await resolveScriptWitnesses(
        {
          action: { ...action, authorizers: [{ type: "script", hash: ownerHash }] },
          otherTxParts: {
            referenceInputs: [callerRef, nodeRef],
            withdrawals: [{ type: "script", hash: ownerHash }],
            redeemerCounts: { spend: 2, mint: 0, cert: 1 },
          },
        },
        { network, dataProvider },
      ),
    );

    expect(resolvedAction.withdrawals[0]?.redeemerHex).toBe("05");
    expect(resolvedAction.mints[0]?.redeemerHex).toBe("02");
  });

  it("should fail on a script authorizer without a withdrawal", async () => {
    const resolvedAction = await resolveScriptWitnesses(
      { action: { ...action, authorizers: [{ type: "script", hash: ownerHash }] } },
      { network, dataProvider },
    );
    assert(isErr(resolvedAction));
    expect(resolvedAction.message).toContain(ownerHash);
  });
});
