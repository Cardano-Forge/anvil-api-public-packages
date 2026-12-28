import { type Utxo, buildAddress } from "@ada-anvil/csl";
import type { Network, OutputRef } from "@ada-anvil/utils";
import { assert, isErr, unwrap } from "trynot";
import { describe, expect, it, vi } from "vitest";
import type { DataProvider, ProgrammableHolding, WithOutputRef } from "../src/data-provider";
import type { RegistryNode } from "../src/registry-node";
import { selectProgrammableInputs } from "../src/select-programmable-inputs";

const network: Network = "preprod";
const plbHash = "b0".repeat(28);
const deployment = { programmableLogicBase: { hash: plbHash } };

const policyId = "aa".repeat(28);
const unregisteredPolicyId = "cc".repeat(28);
const unit = `${policyId}01`;

const owner = buildAddress(
  {
    payment: { type: "key", hash: "01".repeat(28) },
    stake: { type: "key", hash: "02".repeat(28) },
  },
  { network },
)
  .to_address()
  .to_bech32();
const ownerProgrammableAddress = buildAddress(
  { payment: { type: "script", hash: plbHash }, stake: { type: "key", hash: "02".repeat(28) } },
  { network },
)
  .to_address()
  .to_bech32();

const registryNode: WithOutputRef<RegistryNode> = {
  outputRef: `${"0e".repeat(32)}#0`,
  key: policyId,
  next: "ff".repeat(28),
  mintingLogicScript: { type: "script", hash: "31".repeat(28) },
  transferLogicScript: { type: "script", hash: "c0".repeat(28) },
  thirdPartyLogicScript: { type: "script", hash: "e0".repeat(28) },
  unfrackingLogicScript: { type: "key", hash: "" },
  globalStateCs: "",
};

function buildUtxo(input: { txHashByte: string; quantity: bigint }): Utxo {
  const outputRef: OutputRef = `${input.txHashByte.repeat(32)}#0`;
  return {
    outputRef,
    address: ownerProgrammableAddress,
    value: {
      lovelace: 2_000_000n,
      assets: [{ policyId, assetName: "01", quantity: input.quantity }],
    },
  };
}

function createDataProvider(utxos: Utxo[]) {
  return {
    fetchRegistryNodesAtOrBelow: vi.fn(
      async (queries: Parameters<DataProvider["fetchRegistryNodesAtOrBelow"]>[0]) =>
        queries.map((query) => {
          if (query.key === policyId) return registryNode;
          return undefined;
        }),
    ),
    fetchProgrammableHoldings: vi.fn(
      async (queries: Parameters<DataProvider["fetchProgrammableHoldings"]>[0]) =>
        queries.map((query) => {
          const holdings: ProgrammableHolding[] = [];
          for (const utxo of utxos) {
            for (const asset of utxo.value.assets) {
              if (`${asset.policyId}${asset.assetName}` !== query.unit) continue;
              holdings.push({ outputRef: utxo.outputRef, quantity: BigInt(asset.quantity) });
            }
          }
          return holdings;
        }),
    ),
    fetchUtxos: vi.fn(async (queries: Parameters<DataProvider["fetchUtxos"]>[0]) =>
      queries.map((query) => utxos.find((utxo) => utxo.outputRef === query.outputRef)),
    ),
  };
}

function buildOutputs(quantity: bigint) {
  return [{ value: { lovelace: 0n, assets: [{ policyId, assetName: "01", quantity }] } }];
}

describe("selectProgrammableInputs", () => {
  it("should spend the largest UTxOs first and return the surplus at the owner's programmable address", async () => {
    const small = buildUtxo({ txHashByte: "11", quantity: 2n });
    const large = buildUtxo({ txHashByte: "22", quantity: 4n });
    const medium = buildUtxo({ txHashByte: "33", quantity: 3n });
    const dataProvider = createDataProvider([small, large, medium]);

    const selection = unwrap(
      await selectProgrammableInputs(
        { owner, outputs: buildOutputs(5n), mintedUnits: new Map() },
        { network, deployment, dataProvider },
      ),
    );

    expect(selection.inputs).toStrictEqual([large, medium]);
    expect(selection.changeOutput).toStrictEqual({
      address: ownerProgrammableAddress,
      value: { lovelace: 0n, assets: [{ policyId, assetName: "01", quantity: 2n }] },
    });
    expect(selection.registryNodeByPolicyId.get(policyId)).toBe(registryNode);
    expect(dataProvider.fetchProgrammableHoldings).toHaveBeenCalledWith([
      { address: ownerProgrammableAddress, unit },
    ]);
    expect(dataProvider.fetchUtxos).toHaveBeenCalledWith([
      { outputRef: large.outputRef },
      { outputRef: medium.outputRef },
    ]);
  });

  it("should count a UTxO selected for one missing unit toward the other missing units it holds", async () => {
    const bothUnits: Utxo = {
      outputRef: `${"11".repeat(32)}#0`,
      address: ownerProgrammableAddress,
      value: {
        lovelace: 2_000_000n,
        assets: [
          { policyId, assetName: "01", quantity: 3n },
          { policyId, assetName: "02", quantity: 1n },
        ],
      },
    };
    const largerSecondUnit: Utxo = {
      outputRef: `${"22".repeat(32)}#0`,
      address: ownerProgrammableAddress,
      value: { lovelace: 2_000_000n, assets: [{ policyId, assetName: "02", quantity: 2n }] },
    };
    const dataProvider = createDataProvider([bothUnits, largerSecondUnit]);

    const selection = unwrap(
      await selectProgrammableInputs(
        {
          owner,
          outputs: [
            {
              value: {
                lovelace: 0n,
                assets: [
                  { policyId, assetName: "01", quantity: 1n },
                  { policyId, assetName: "02", quantity: 1n },
                ],
              },
            },
          ],
          mintedUnits: new Map(),
        },
        { network, deployment, dataProvider },
      ),
    );

    expect(selection.inputs).toStrictEqual([bothUnits]);
    expect(selection.changeOutput?.value.assets).toStrictEqual([
      { policyId, assetName: "01", quantity: 2n },
    ]);
    expect(dataProvider.fetchProgrammableHoldings).toHaveBeenCalledWith([
      { address: ownerProgrammableAddress, unit },
      { address: ownerProgrammableAddress, unit: `${policyId}02` },
    ]);
    expect(dataProvider.fetchUtxos).toHaveBeenCalledWith([{ outputRef: bothUnits.outputRef }]);
  });

  it("should spend the required inputs first and skip the excluded UTxOs", async () => {
    const required = buildUtxo({ txHashByte: "11", quantity: 1n });
    const excluded = buildUtxo({ txHashByte: "22", quantity: 9n });
    const other = buildUtxo({ txHashByte: "33", quantity: 2n });
    const dataProvider = createDataProvider([required, excluded, other]);

    const selection = unwrap(
      await selectProgrammableInputs(
        {
          owner,
          outputs: buildOutputs(3n),
          mintedUnits: new Map(),
          requiredInputs: [required],
          excludedOutputRefs: [excluded.outputRef],
        },
        { network, deployment, dataProvider },
      ),
    );

    expect(selection.inputs).toStrictEqual([required, other]);
    expect(selection.changeOutput).toBeUndefined();
  });

  it("should count a burn as required and a mint as provided", async () => {
    const utxo = buildUtxo({ txHashByte: "11", quantity: 5n });
    const dataProvider = createDataProvider([utxo]);

    const burn = unwrap(
      await selectProgrammableInputs(
        { owner, outputs: [], mintedUnits: new Map([[unit, -2n]]) },
        { network, deployment, dataProvider },
      ),
    );
    expect(burn.inputs).toStrictEqual([utxo]);
    expect(burn.changeOutput?.value.assets).toStrictEqual([
      { policyId, assetName: "01", quantity: 3n },
    ]);

    const mint = unwrap(
      await selectProgrammableInputs(
        { owner, outputs: buildOutputs(2n), mintedUnits: new Map([[unit, 2n]]) },
        { network, deployment, dataProvider },
      ),
    );
    expect(mint.inputs).toStrictEqual([]);
    expect(dataProvider.fetchProgrammableHoldings).toHaveBeenCalledTimes(1);
  });

  it("should ignore the units of unregistered policies", async () => {
    const dataProvider = createDataProvider([]);

    const selection = unwrap(
      await selectProgrammableInputs(
        {
          owner,
          outputs: [
            {
              value: {
                lovelace: 0n,
                assets: [{ policyId: unregisteredPolicyId, assetName: "", quantity: 1n }],
              },
            },
          ],
          mintedUnits: new Map(),
        },
        { network, deployment, dataProvider },
      ),
    );

    expect(selection.inputs).toStrictEqual([]);
    expect(dataProvider.fetchProgrammableHoldings).not.toHaveBeenCalled();
  });

  it("should fail when the owner's UTxOs do not cover the outputs", async () => {
    const dataProvider = createDataProvider([buildUtxo({ txHashByte: "11", quantity: 1n })]);

    const selection = await selectProgrammableInputs(
      { owner, outputs: buildOutputs(3n), mintedUnits: new Map() },
      { network, deployment, dataProvider },
    );

    assert(isErr(selection));
    expect(selection.message).toBe(
      `Failed to select the programmable inputs > Insufficient programmable token balance, missing ${unit} (2)`,
    );
  });
});
