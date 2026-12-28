import { type Utxo, buildAddress } from "@ada-anvil/csl";
import type { Network, OutputRef, ParsedCredential } from "@ada-anvil/utils";
import { assert, isErr, unwrap } from "trynot";
import { describe, expect, it, vi } from "vitest";
import {
  type CoreRulesSettings,
  serializeCoreRulesSettingsDatum,
} from "../src/core-rules-settings";
import type { DataProvider, WithOutputRef } from "../src/data-provider";
import { createIndexGetter } from "../src/index-getter";
import { serializeOwnerDatum } from "../src/owner-datum";
import { parseProgrammableUtxoOwner } from "../src/programmable-utxo-owner";
import { serializeRedeemer } from "../src/redeemer";
import type { RegistryNode } from "../src/registry-node";
import { RejectionError } from "../src/rejection-error";
import { type ProgrammableAction, resolveTransferAction } from "../src/resolve-transfer-action";
import type { TokenConfig } from "../src/token-config";

const network: Network = "preprod";
const now = 1_750_000_000_000;

const deployment = {
  programmableLogicBase: { hash: "b0".repeat(28) },
  programmableLogicGlobal: { hash: "b1".repeat(28) },
  transfer: { hash: "b2".repeat(28) },
  issuanceLogic: { hash: "b3".repeat(28) },
  coreRules: { hash: "c0".repeat(28) },
  protocolParamsRef: `${"f4".repeat(32)}#0` as OutputRef,
};

const policyId = "aa".repeat(28);
const otherPolicyId = "bb".repeat(28);
const otherTransferLogicHash = "e0".repeat(28);
const transferRulesScript = "d0".repeat(28);
const configRef: OutputRef = `${"03".repeat(32)}#0`;

const alice: ParsedCredential = { type: "key", hash: "a1".repeat(28) };
const bob: ParsedCredential = { type: "key", hash: "b9".repeat(28) };

function buildProgrammableAddress(owner: ParsedCredential): string {
  return buildAddress(
    { payment: { type: "script", hash: deployment.programmableLogicBase.hash }, stake: owner },
    { network },
  )
    .to_address()
    .to_bech32();
}

function buildRegistryNode(input: { key: string; next: string; transferLogicHash: string }) {
  return {
    outputRef: `${input.key.slice(0, 2).repeat(32)}#0` as OutputRef,
    key: input.key,
    next: input.next,
    mintingLogicScript: { type: "script", hash: "31".repeat(28) },
    transferLogicScript: { type: "script", hash: input.transferLogicHash },
    thirdPartyLogicScript: { type: "script", hash: "32".repeat(28) },
    unfrackingLogicScript: { type: "key", hash: "" },
    globalStateCs: "",
  } satisfies WithOutputRef<RegistryNode>;
}

const registryNode = buildRegistryNode({
  key: policyId,
  next: otherPolicyId,
  transferLogicHash: deployment.coreRules.hash,
});
const otherRegistryNode = buildRegistryNode({
  key: otherPolicyId,
  next: "ff".repeat(28),
  transferLogicHash: otherTransferLogicHash,
});

const anyoneSettings: CoreRulesSettings = {
  paused: false,
  ownersReceiving: { allow: "anyone", deny: [] },
  ownersSending: { allow: "anyone", deny: [] },
  scriptsReceiving: { allow: "anyone", deny: [] },
  scriptsSending: { allow: "anyone", deny: [] },
};

function buildTokenConfig(settings: CoreRulesSettings) {
  return {
    outputRef: configRef,
    admin: alice,
    mintRulesScripts: [],
    transferRulesScripts: [transferRulesScript],
    settings: [
      [deployment.coreRules.hash, unwrap(serializeCoreRulesSettingsDatum(settings, { network }))],
    ] as [string, string][],
  } satisfies WithOutputRef<TokenConfig>;
}

function createDataProvider(input: { settings?: CoreRulesSettings }) {
  return {
    fetchRegistryNodesAtOrBelow: vi.fn(
      async (queries: Parameters<DataProvider["fetchRegistryNodesAtOrBelow"]>[0]) =>
        queries.map((query) => {
          if (query.key >= otherPolicyId) return otherRegistryNode;
          if (query.key >= policyId) return registryNode;
          return undefined;
        }),
    ),
    fetchListNodesAtOrBelow: vi.fn(async () => []),
    fetchTokenConfigs: vi.fn(async (queries: Parameters<DataProvider["fetchTokenConfigs"]>[0]) =>
      queries.map(() => buildTokenConfig(input.settings ?? anyoneSettings)),
    ),
  };
}

function buildUtxo(input: { owner: ParsedCredential; unit: string; quantity: bigint }): Utxo {
  return {
    outputRef: `${input.owner.hash.slice(0, 2).repeat(32)}#1`,
    address: buildProgrammableAddress(input.owner),
    value: {
      lovelace: 2_000_000n,
      assets: [
        {
          policyId: input.unit.slice(0, 56),
          assetName: input.unit.slice(56),
          quantity: input.quantity,
        },
      ],
    },
  };
}

function buildOutput(input: { address: string; unit: string; quantity: bigint }) {
  return {
    address: input.address,
    value: {
      lovelace: 2_000_000n,
      assets: [
        {
          policyId: input.unit.slice(0, 56),
          assetName: input.unit.slice(56),
          quantity: input.quantity,
        },
      ],
    },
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

describe("resolveTransferAction", () => {
  it("should spend the inputs and add the transfer, core rules and rules scripts withdrawals", async () => {
    const dataProvider = createDataProvider({});
    const input = buildUtxo({ owner: alice, unit: `${policyId}01`, quantity: 1n });
    const outputs = [
      buildOutput({
        address: buildProgrammableAddress(bob),
        unit: `${policyId}01`,
        quantity: 1n,
      }),
    ];

    const output = unwrap(
      await resolveTransferAction(
        {
          inputs: [input],
          outputs,
          now,
        },
        { network, deployment, dataProvider },
      ),
    );

    expect(output.spends.map((spend) => [spend.outputRef, spend.hash])).toStrictEqual([
      [input.outputRef, deployment.programmableLogicBase.hash],
    ]);
    expect(output.withdrawals.map((withdrawal) => withdrawal.hash)).toStrictEqual([
      deployment.programmableLogicGlobal.hash,
      deployment.transfer.hash,
      deployment.coreRules.hash,
      transferRulesScript,
    ]);
    expect(output.mints).toStrictEqual([]);
    expect(output.outputs).toStrictEqual(outputs);
    expect(output.authorizers).toStrictEqual([alice]);
    expect(output.referenceInputs).toStrictEqual([
      configRef,
      registryNode.outputRef,
      deployment.protocolParamsRef,
    ]);
    serializeEveryRedeemer(output);
  });

  it("should withdraw from a transfer logic outside core rules with a void redeemer and fetch no config", async () => {
    const dataProvider = createDataProvider({});

    const output = unwrap(
      await resolveTransferAction(
        {
          inputs: [buildUtxo({ owner: alice, unit: `${otherPolicyId}01`, quantity: 1n })],
          outputs: [
            buildOutput({
              address: buildProgrammableAddress(bob),
              unit: `${otherPolicyId}01`,
              quantity: 1n,
            }),
          ],
          now,
        },
        { network, deployment, dataProvider },
      ),
    );

    expect(output.withdrawals.map((withdrawal) => withdrawal.hash)).toStrictEqual([
      otherTransferLogicHash,
      deployment.programmableLogicGlobal.hash,
      deployment.transfer.hash,
    ]);
    expect(output.withdrawals[0]?.redeemer.value).toBe("d87980");
    expect(dataProvider.fetchTokenConfigs).not.toHaveBeenCalled();
    serializeEveryRedeemer(output);
  });

  it("should mint through the issuance policy and the issuance logic", async () => {
    const output = unwrap(
      await resolveTransferAction(
        {
          inputs: [],
          outputs: [
            buildOutput({
              address: buildProgrammableAddress(bob),
              unit: `${otherPolicyId}01`,
              quantity: 5n,
            }),
          ],
          mintedUnits: new Map([[`${otherPolicyId}01`, 5n]]),
          now,
        },
        { network, deployment, dataProvider: createDataProvider({}) },
      ),
    );

    expect(output.spends).toStrictEqual([]);
    expect(output.mints.map((mint) => mint.policyId)).toStrictEqual([otherPolicyId]);
    expect(output.withdrawals.map((withdrawal) => withdrawal.hash)).toStrictEqual([
      deployment.issuanceLogic.hash,
    ]);
    expect(output.referenceInputs).toStrictEqual([
      otherRegistryNode.outputRef,
      deployment.protocolParamsRef,
    ]);
    serializeEveryRedeemer(output);
  });

  it("should use the given registry nodes and fetch only the missing ones", async () => {
    const dataProvider = createDataProvider({});

    unwrap(
      await resolveTransferAction(
        {
          inputs: [buildUtxo({ owner: alice, unit: `${otherPolicyId}01`, quantity: 1n })],
          outputs: [
            buildOutput({
              address: buildProgrammableAddress(bob),
              unit: `${otherPolicyId}01`,
              quantity: 1n,
            }),
          ],
          now,
          registryNodeByPolicyId: new Map([[otherPolicyId, otherRegistryNode]]),
        },
        { network, deployment, dataProvider },
      ),
    );

    expect(dataProvider.fetchRegistryNodesAtOrBelow).not.toHaveBeenCalled();
  });

  it("should return the rejection of core rules", async () => {
    const output = await resolveTransferAction(
      {
        inputs: [buildUtxo({ owner: alice, unit: `${policyId}01`, quantity: 1n })],
        outputs: [
          buildOutput({
            address: buildProgrammableAddress(bob),
            unit: `${policyId}01`,
            quantity: 1n,
          }),
        ],
        now,
      },
      {
        network,
        deployment,
        dataProvider: createDataProvider({ settings: { ...anyoneSettings, paused: true } }),
      },
    );

    assert(output instanceof RejectionError);
    expect(output.code).toBe("paused");
  });

  it("should fail when the outputs don't balance the inputs and the mint", async () => {
    const unit = `${policyId}01`;
    const outputs = [buildOutput({ address: buildProgrammableAddress(bob), unit, quantity: 3n })];
    const ctx = { network, deployment, dataProvider: createDataProvider({}) };

    const mintWithoutMintedUnits = await resolveTransferAction({ inputs: [], outputs, now }, ctx);
    assert(isErr(mintWithoutMintedUnits));
    expect(mintWithoutMintedUnits.message).toContain(`The outputs hold 3 ${unit} more than`);

    const transferWithoutChange = await resolveTransferAction(
      { inputs: [buildUtxo({ owner: alice, unit, quantity: 5n })], outputs, now },
      ctx,
    );
    assert(isErr(transferWithoutChange));
    expect(transferWithoutChange.message).toContain(`The outputs hold 2 ${unit} less than`);
  });

  it("should fail on programmable units at an address that is not programmable", async () => {
    const keyAddress = buildAddress({ payment: bob }, { network }).to_address().to_bech32();

    const output = await resolveTransferAction(
      {
        inputs: [buildUtxo({ owner: alice, unit: `${policyId}01`, quantity: 1n })],
        outputs: [buildOutput({ address: keyAddress, unit: `${policyId}01`, quantity: 1n })],
        now,
      },
      { network, deployment, dataProvider: createDataProvider({}) },
    );

    assert(isErr(output));
    expect(output.message).toContain(
      `Output 0 holds programmable units at ${keyAddress}, which is not a programmable address`,
    );
  });

  it("should fail on a programmable output with a datum hash", async () => {
    const output = await resolveTransferAction(
      {
        inputs: [buildUtxo({ owner: alice, unit: `${policyId}01`, quantity: 1n })],
        outputs: [
          {
            ...buildOutput({
              address: buildProgrammableAddress(bob),
              unit: `${policyId}01`,
              quantity: 1n,
            }),
            dataHash: "dd".repeat(32),
          },
        ],
        now,
      },
      { network, deployment, dataProvider: createDataProvider({}) },
    );

    assert(isErr(output));
    expect(output.message).toContain(
      "Programmable output 0 has a datum hash or a reference script",
    );
  });
});

describe("serializeOwnerDatum", () => {
  it("should put the owner first, where core rules reads it", () => {
    const script: ParsedCredential = { type: "script", hash: "5a".repeat(28) };
    const datumHex = unwrap(serializeOwnerDatum({ owner: alice }, { network }));
    expect(
      unwrap(parseProgrammableUtxoOwner({ stakeCredential: script, datumHex }, { network })),
    ).toStrictEqual(alice);
  });
});
