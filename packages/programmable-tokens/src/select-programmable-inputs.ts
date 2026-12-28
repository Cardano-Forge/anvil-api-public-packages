import type { Utxo } from "@ada-anvil/csl";
import { type OutputRef, err, parseUnit } from "@ada-anvil/utils";
import { type Result, unwrap } from "trynot";
import type { DataProvider, ProgrammableHolding } from "./data-provider";
import type { DeploymentCtx } from "./deployment";
import { buildProgrammableAddress } from "./programmable-address";
import {
  type RegistryNodeByPolicyId,
  fetchMissingRegistryNodes,
  isRegisteredPolicy,
} from "./registry-node";
import { addQuantity, getMissingUnits, getQuantityByUnit } from "./units";

export type TxOutput = Omit<Utxo, "outputRef">;

export type SelectProgrammableInputsInput = {
  /** Address of the owner, or its programmable address */
  owner: string;
  outputs: Pick<TxOutput, "value">[];
  /** Quantity by unit, negative for a burn */
  mintedUnits?: Map<string, bigint>;
  /** Spent whatever the balance, before any selected UTxO */
  requiredInputs?: Utxo[];
  excludedOutputRefs?: OutputRef[];
};

export type SelectProgrammableInputsOutput = {
  inputs: Utxo[];
  /** The surplus of programmable units at the owner's programmable address. The builder sets the min ADA */
  changeOutput?: TxOutput;
  registryNodeByPolicyId: RegistryNodeByPolicyId;
};

/**
 * Selects the owner's programmable UTxOs that cover the programmable units of the outputs and
 * the burns, the largest UTxOs first for each missing unit. It selects on the holdings and fetches
 * the outputs of the selected UTxOs only
 */
export async function selectProgrammableInputs(
  input: SelectProgrammableInputsInput,
  ctx: {
    dataProvider: Pick<
      DataProvider,
      "fetchRegistryNodesAtOrBelow" | "fetchProgrammableHoldings" | "fetchUtxos"
    >;
  } & DeploymentCtx<"programmableLogicBase">,
): Promise<Result<SelectProgrammableInputsOutput>> {
  try {
    const ownerProgrammableAddress = unwrap(buildProgrammableAddress(input.owner, ctx));
    const mintedUnits = input.mintedUnits ?? new Map<string, bigint>();
    const requiredInputs = input.requiredInputs ?? [];
    const registryNodeByPolicyId: RegistryNodeByPolicyId = new Map();

    const outputQuantityByUnits = input.outputs.map((output) => getQuantityByUnit(output.value));
    const requiredInputQuantityByUnits = requiredInputs.map((utxo) =>
      getQuantityByUnit(utxo.value),
    );
    {
      const policyIds = new Set<string>();
      for (const quantityByUnit of [...outputQuantityByUnits, ...requiredInputQuantityByUnits]) {
        for (const unit of quantityByUnit.keys()) policyIds.add(parseUnit(unit).policyId);
      }
      for (const unit of mintedUnits.keys()) policyIds.add(parseUnit(unit).policyId);
      unwrap(await fetchMissingRegistryNodes({ policyIds, registryNodeByPolicyId }, ctx));
    }

    const requiredUnits = new Map<string, bigint>();
    const providedUnits = new Map<string, bigint>();
    {
      for (const quantityByUnit of outputQuantityByUnits) {
        for (const [unit, quantity] of quantityByUnit) {
          if (quantity <= 0n) continue;
          if (!isRegisteredPolicy(parseUnit(unit).policyId, { registryNodeByPolicyId })) continue;
          addQuantity({ unit, quantity }, { quantityByUnit: requiredUnits });
        }
      }
      for (const [unit, quantity] of mintedUnits) {
        if (!isRegisteredPolicy(parseUnit(unit).policyId, { registryNodeByPolicyId })) continue;
        if (quantity > 0n) addQuantity({ unit, quantity }, { quantityByUnit: providedUnits });
        if (quantity < 0n) {
          addQuantity({ unit, quantity: -quantity }, { quantityByUnit: requiredUnits });
        }
      }
      for (const quantityByUnit of requiredInputQuantityByUnits) {
        for (const [unit, quantity] of quantityByUnit) {
          if (!isRegisteredPolicy(parseUnit(unit).policyId, { registryNodeByPolicyId })) continue;
          addQuantity({ unit, quantity }, { quantityByUnit: providedUnits });
        }
      }
    }

    const inputs = [...requiredInputs];
    const missingUnits = getMissingUnits({ requiredUnits, providedUnits });
    if (missingUnits.size) {
      const excludedOutputRefs = new Set<OutputRef>(input.excludedOutputRefs);
      for (const utxo of requiredInputs) excludedOutputRefs.add(utxo.outputRef);

      const selectedOutputRefs = new Set<OutputRef>();
      {
        const missingUnitList = Array.from(missingUnits.keys());
        const holdingsByQuery = await ctx.dataProvider.fetchProgrammableHoldings(
          missingUnitList.map((unit) => ({ address: ownerProgrammableAddress, unit })),
        );
        // A UTxO selected for one unit also covers the other missing units that it holds
        const holdingQuantityByUnitByOutputRef = new Map<OutputRef, Map<string, bigint>>();
        for (const [queryIndex, unit] of missingUnitList.entries()) {
          for (const holding of holdingsByQuery[queryIndex] ?? []) {
            if (excludedOutputRefs.has(holding.outputRef)) continue;
            let holdingQuantityByUnit = holdingQuantityByUnitByOutputRef.get(holding.outputRef);
            if (!holdingQuantityByUnit) {
              holdingQuantityByUnit = new Map();
              holdingQuantityByUnitByOutputRef.set(holding.outputRef, holdingQuantityByUnit);
            }
            holdingQuantityByUnit.set(unit, holding.quantity);
          }
        }

        const coveredUnits = new Map(providedUnits);
        for (const [queryIndex, unit] of missingUnitList.entries()) {
          const unitHoldings: ProgrammableHolding[] = [];
          for (const holding of holdingsByQuery[queryIndex] ?? []) {
            if (excludedOutputRefs.has(holding.outputRef)) continue;
            if (selectedOutputRefs.has(holding.outputRef)) continue;
            unitHoldings.push(holding);
          }
          unitHoldings.sort((first, second) => {
            if (first.quantity > second.quantity) return -1;
            if (first.quantity < second.quantity) return 1;
            return 0;
          });

          for (const holding of unitHoldings) {
            if ((requiredUnits.get(unit) ?? 0n) <= (coveredUnits.get(unit) ?? 0n)) break;
            selectedOutputRefs.add(holding.outputRef);
            for (const [holdingUnit, quantity] of holdingQuantityByUnitByOutputRef.get(
              holding.outputRef,
            ) ?? []) {
              addQuantity({ unit: holdingUnit, quantity }, { quantityByUnit: coveredUnits });
            }
          }
        }
      }

      if (selectedOutputRefs.size) {
        const selectedOutputRefList = Array.from(selectedOutputRefs);
        const selectedUtxos = await ctx.dataProvider.fetchUtxos(
          selectedOutputRefList.map((outputRef) => ({ outputRef })),
        );
        const selectedQuantityByUnits: Map<string, bigint>[] = [];
        const selectedPolicyIds = new Set<string>();
        for (const [utxoIndex, utxo] of selectedUtxos.entries()) {
          if (!utxo) {
            throw new Error(
              `Programmable UTxO ${selectedOutputRefList[utxoIndex]} is unknown or spent`,
            );
          }
          inputs.push(utxo);
          const quantityByUnit = getQuantityByUnit(utxo.value);
          selectedQuantityByUnits.push(quantityByUnit);
          for (const unit of quantityByUnit.keys()) selectedPolicyIds.add(parseUnit(unit).policyId);
        }
        unwrap(
          await fetchMissingRegistryNodes(
            { policyIds: selectedPolicyIds, registryNodeByPolicyId },
            ctx,
          ),
        );

        for (const quantityByUnit of selectedQuantityByUnits) {
          for (const [unit, quantity] of quantityByUnit) {
            if (!isRegisteredPolicy(parseUnit(unit).policyId, { registryNodeByPolicyId })) continue;
            addQuantity({ unit, quantity }, { quantityByUnit: providedUnits });
          }
        }
      }

      const stillMissingUnits = getMissingUnits({ requiredUnits, providedUnits });
      if (stillMissingUnits.size) {
        const missingList = Array.from(stillMissingUnits)
          .map(([unit, quantity]) => `${unit} (${quantity})`)
          .join(", ");
        throw new Error(`Insufficient programmable token balance, missing ${missingList}`);
      }
    }

    const output: SelectProgrammableInputsOutput = { inputs, registryNodeByPolicyId };
    {
      const changeAssets: TxOutput["value"]["assets"] = [];
      for (const [unit, providedQuantity] of providedUnits) {
        const changeQuantity = providedQuantity - (requiredUnits.get(unit) ?? 0n);
        if (changeQuantity <= 0n) continue;
        const parsedUnit = parseUnit(unit);
        changeAssets.push({
          policyId: parsedUnit.policyId,
          assetName: parsedUnit.assetName,
          quantity: changeQuantity,
        });
      }
      if (changeAssets.length) {
        output.changeOutput = {
          address: ownerProgrammableAddress,
          value: { lovelace: 0n, assets: changeAssets },
        };
      }
    }

    return output;
  } catch (error) {
    return err(error, "Failed to select the programmable inputs");
  }
}
