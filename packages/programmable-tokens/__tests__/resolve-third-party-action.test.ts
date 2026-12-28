import { type Utxo, buildAddress } from "@ada-anvil/csl";
import type { Network, OutputRef, ParsedCredential } from "@ada-anvil/utils";
import { assert, isErr, unwrap } from "trynot";
import { describe, expect, it, vi } from "vitest";
import type { DataProvider, WithOutputRef } from "../src/data-provider";
import { serializeEnforcementSettingsDatum } from "../src/enforcement-settings";
import { createIndexGetter } from "../src/index-getter";
import { serializeRedeemer } from "../src/redeemer";
import type { RegistryNode } from "../src/registry-node";
import { RejectionError } from "../src/rejection-error";
import { resolveThirdPartyAction } from "../src/resolve-third-party-action";
import type { ProgrammableAction } from "../src/resolve-transfer-action";
import type { TokenConfig } from "../src/token-config";

const network: Network = "preprod";

const deployment = {
  programmableLogicBase: { hash: "b0".repeat(28) },
  programmableLogicGlobal: { hash: "b1".repeat(28) },
  thirdParty: { hash: "b4".repeat(28) },
  enforcement: { hash: "e0".repeat(28) },
  issuanceLogic: { hash: "b3".repeat(28) },
  protocolParamsRef: `${"f4".repeat(32)}#0` as OutputRef,
};

const policyId = "aa".repeat(28);
const unit = `${policyId}01`;
const mintingLogicHash = "31".repeat(28);
const configRef: OutputRef = `${"03".repeat(32)}#0`;

const alice: ParsedCredential = { type: "key", hash: "a1".repeat(28) };
const enforcer: ParsedCredential = { type: "key", hash: "e2".repeat(28) };

const aliceProgrammableAddress = buildAddress(
  { payment: { type: "script", hash: deployment.programmableLogicBase.hash }, stake: alice },
  { network },
)
  .to_address()
  .to_bech32();

function buildRegistryNode(thirdPartyLogicHash: string) {
  return {
    outputRef: `${"0a".repeat(32)}#0` as OutputRef,
    key: policyId,
    next: "ff".repeat(28),
    mintingLogicScript: { type: "script", hash: mintingLogicHash },
    transferLogicScript: { type: "script", hash: "c0".repeat(28) },
    thirdPartyLogicScript: { type: "script", hash: thirdPartyLogicHash },
    unfrackingLogicScript: { type: "key", hash: "" },
    globalStateCs: "",
  } satisfies WithOutputRef<RegistryNode>;
}

const tokenConfig = {
  outputRef: configRef,
  admin: alice,
  mintRulesScripts: [],
  transferRulesScripts: [],
  settings: [
    [
      deployment.enforcement.hash,
      unwrap(serializeEnforcementSettingsDatum({ enforcer }, { network })),
    ],
  ] as [string, string][],
} satisfies WithOutputRef<TokenConfig>;

function createDataProvider(registryNode = buildRegistryNode(deployment.enforcement.hash)) {
  return {
    fetchRegistryNodesAtOrBelow: vi.fn(
      async (queries: Parameters<DataProvider["fetchRegistryNodesAtOrBelow"]>[0]) =>
        queries.map(() => registryNode),
    ),
    fetchTokenConfigs: vi.fn(async () => [tokenConfig]),
  };
}

const input: Utxo = {
  outputRef: `${"11".repeat(32)}#0`,
  address: aliceProgrammableAddress,
  value: { lovelace: 2_000_000n, assets: [{ policyId, assetName: "01", quantity: 5n }] },
  inlineDatum: "d87980",
};

function buildReceiverOutput(quantity: bigint) {
  return {
    address: aliceProgrammableAddress,
    value: { lovelace: 2_000_000n, assets: [{ policyId, assetName: "01", quantity }] },
  };
}

function serializeEveryRedeemer(output: ProgrammableAction) {
  const getIndex = createIndexGetter({
    referenceInputs: output.referenceInputs,
    withdrawals: output.withdrawals.map((withdrawal) => ({
      type: "script",
      hash: withdrawal.hash,
    })),
    redeemerCounts: { spend: output.spends.length, mint: output.mints.length, cert: 0 },
  });
  for (const scriptInteraction of [...output.spends, ...output.withdrawals, ...output.mints]) {
    unwrap(serializeRedeemer(scriptInteraction.redeemer, { getIndex, network }));
  }
}

describe("resolveThirdPartyAction", () => {
  it("should pair each input with an output that keeps the rest, and require the enforcer", async () => {
    const output = unwrap(
      await resolveThirdPartyAction(
        { inputs: [input], outputs: [buildReceiverOutput(3n)], mintedUnits: new Map() },
        { network, deployment, dataProvider: createDataProvider() },
      ),
    );

    expect(output.outputs).toStrictEqual([
      {
        address: aliceProgrammableAddress,
        value: { lovelace: 2_000_000n, assets: [{ policyId, assetName: "01", quantity: 2n }] },
        inlineDatum: "d87980",
      },
      buildReceiverOutput(3n),
    ]);
    expect(output.spends.map((spend) => spend.outputRef)).toStrictEqual([input.outputRef]);
    expect(output.withdrawals.map((withdrawal) => withdrawal.hash)).toStrictEqual([
      deployment.programmableLogicGlobal.hash,
      deployment.thirdParty.hash,
      deployment.enforcement.hash,
    ]);
    expect(output.authorizers).toStrictEqual([enforcer]);
    expect(output.referenceInputs).toStrictEqual([
      configRef,
      buildRegistryNode(deployment.enforcement.hash).outputRef,
      deployment.protocolParamsRef,
    ]);
    serializeEveryRedeemer(output);
  });

  it("should burn through the minting logic and the issuance", async () => {
    const output = unwrap(
      await resolveThirdPartyAction(
        {
          inputs: [input],
          outputs: [],
          mintedUnits: new Map([[unit, -5n]]),
        },
        { network, deployment, dataProvider: createDataProvider() },
      ),
    );

    expect(output.outputs[0]?.value.assets).toStrictEqual([]);
    expect(output.mints.map((mint) => mint.policyId)).toStrictEqual([policyId]);
    expect(output.withdrawals.map((withdrawal) => withdrawal.hash)).toStrictEqual([
      deployment.programmableLogicGlobal.hash,
      deployment.thirdParty.hash,
      deployment.enforcement.hash,
      mintingLogicHash,
      deployment.issuanceLogic.hash,
    ]);
    serializeEveryRedeemer(output);
  });

  it("should return the rejection when the third-party logic is not the enforcement", async () => {
    const output = await resolveThirdPartyAction(
      { inputs: [input], outputs: [buildReceiverOutput(1n)], mintedUnits: new Map() },
      { network, deployment, dataProvider: createDataProvider(buildRegistryNode("99".repeat(28))) },
    );

    assert(output instanceof RejectionError);
    expect(output.code).toBe("third_party_logic_invalid");
  });

  it("should fail on a mint and on more taken units than the inputs hold", async () => {
    const mint = await resolveThirdPartyAction(
      {
        inputs: [input],
        outputs: [buildReceiverOutput(1n)],
        mintedUnits: new Map([[unit, 1n]]),
      },
      { network, deployment, dataProvider: createDataProvider() },
    );
    assert(isErr(mint));
    expect(mint.message).toContain(
      `A third-party action can't mint CIP-113 programmable tokens (${unit})`,
    );

    const overdrawn = await resolveThirdPartyAction(
      { inputs: [input], outputs: [buildReceiverOutput(6n)], mintedUnits: new Map() },
      { network, deployment, dataProvider: createDataProvider() },
    );
    assert(isErr(overdrawn));
    expect(overdrawn.message).toContain(
      `The inputs of the third-party action hold 1 ${unit} less than it takes`,
    );
  });
});
