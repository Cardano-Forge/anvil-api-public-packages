import { type Utxo, getAddressInfo } from "@ada-anvil/csl";
import {
  BigMath,
  type KeysToSnakeCase,
  type WithIndexPlaceholders,
  err,
  isSameCredential,
  parseUnit,
  snakeCaseKeys,
} from "@ada-anvil/utils";
import { assert, type Result, isErr, unwrap } from "trynot";
import type { ProgrammableLogicGlobalRedeemer, ThirdPartyRedeemer } from "./cip113-redeemers";
import { getReferenceInputIndex } from "./core-rules-redeemers";
import type { DataProvider } from "./data-provider";
import { type DeploymentCtx, getDeployment } from "./deployment";
import { buildEnforcementRedeemers } from "./enforcement-redeemers";
import { redeemerShapes } from "./redeemer-shapes";
import {
  type RegistryNodeByPolicyId,
  fetchMissingRegistryNodes,
  isRegisteredPolicy,
} from "./registry-node";
import type { RejectionCtx, RejectionError } from "./rejection-error";
import {
  type ProgrammableAction,
  addAuthorizer,
  addIssuance,
  addProgrammableSpends,
  addWithdrawal,
  completeOutput,
  parseProgrammableOutputs,
  sortUtxos,
} from "./resolve-transfer-action";
import type { TxOutput } from "./select-programmable-inputs";
import { addQuantity, getQuantityByUnit } from "./units";

export type ResolveThirdPartyActionInput = {
  /** The programmable UTxOs that the action acts on, all holding the policy */
  inputs: Utxo[];
  /** In transaction order. The returned outputs put those of the holders before them */
  outputs: TxOutput[];
  /** Net, negative for a burn */
  mintedUnits?: Map<string, bigint>;
  /** From `selectProgrammableInputs` of the same build. Only the missing policies are fetched */
  registryNodeByPolicyId?: RegistryNodeByPolicyId;
};

export type ResolveThirdPartyActionCtx = {
  dataProvider: Pick<DataProvider, "fetchRegistryNodesAtOrBelow" | "fetchTokenConfigs">;
} & DeploymentCtx<
  | "programmableLogicBase"
  | "programmableLogicGlobal"
  | "thirdParty"
  | "enforcement"
  | "issuanceLogic"
  | "protocolParamsRef"
> &
  RejectionCtx;

/**
 * The scripts, reference inputs, signers and outputs of an enforcer action: a seizure or a
 * burn of one programmable token
 * @returns RejectionError when the token's third-party logic is not the enforcement, or the token has no enforcer or one that the enforcement refuses, unless `ctx.shouldSkipRejectionChecks`
 * @returns Error when the action covers no policy or several, mints, or takes more than the inputs hold
 */
export async function resolveThirdPartyAction(
  input: ResolveThirdPartyActionInput,
  ctx: ResolveThirdPartyActionCtx,
): Promise<Result<ProgrammableAction, RejectionError | Error>> {
  try {
    const deployment = getDeployment(ctx);
    const registryNodeByPolicyId: RegistryNodeByPolicyId = new Map(input.registryNodeByPolicyId);
    if (!input.inputs.length) throw new Error("A third-party action needs programmable inputs");

    const mintedUnits = input.mintedUnits ?? new Map<string, bigint>();
    const inputs = sortUtxos(input.inputs);
    const inputQuantityByUnits = inputs.map((utxo) => getQuantityByUnit(utxo.value));

    {
      const policyIds = new Set<string>();
      for (const quantityByUnit of [mintedUnits, ...inputQuantityByUnits]) {
        for (const unit of quantityByUnit.keys()) policyIds.add(parseUnit(unit).policyId);
      }
      for (const output of input.outputs) {
        for (const asset of output.value.assets) policyIds.add(asset.policyId);
      }
      unwrap(await fetchMissingRegistryNodes({ policyIds, registryNodeByPolicyId }, ctx));
    }

    unwrap(parseProgrammableOutputs({ outputs: input.outputs, registryNodeByPolicyId }, ctx));

    // The third-party delegate keeps the balance of the token: it takes what the outputs and the burns need
    const takenUnits = new Map<string, bigint>();
    const takenPolicyIds = new Set<string>();
    for (const output of input.outputs) {
      for (const [unit, quantity] of getQuantityByUnit(output.value)) {
        const outputPolicyId = parseUnit(unit).policyId;
        if (quantity <= 0n) continue;
        if (!isRegisteredPolicy(outputPolicyId, { registryNodeByPolicyId })) continue;
        takenPolicyIds.add(outputPolicyId);
        addQuantity({ unit, quantity }, { quantityByUnit: takenUnits });
      }
    }
    let hasBurn = false;
    for (const [unit, quantity] of mintedUnits) {
      const mintedPolicyId = parseUnit(unit).policyId;
      if (quantity === 0n) continue;
      if (!isRegisteredPolicy(mintedPolicyId, { registryNodeByPolicyId })) continue;
      if (quantity > 0n) {
        throw new Error(`A third-party action can't mint CIP-113 programmable tokens (${unit})`);
      }
      hasBurn = true;
      takenPolicyIds.add(mintedPolicyId);
      addQuantity({ unit, quantity: -quantity }, { quantityByUnit: takenUnits });
    }

    const [policyId] = takenPolicyIds;
    if (!policyId || takenPolicyIds.size > 1) {
      throw new Error(
        "A third-party action must move or burn the assets of exactly one CIP-113 programmable token",
      );
    }
    const registryNode = registryNodeByPolicyId.get(policyId);
    assert(registryNode, `The registry node of policy ${policyId} was not resolved`);

    const pairOutputs: TxOutput[] = [];
    {
      for (const [inputIndex, utxo] of inputs.entries()) {
        const quantityByUnit = inputQuantityByUnits[inputIndex] ?? new Map<string, bigint>();
        let isHoldingPolicy = false;
        for (const unit of quantityByUnit.keys()) {
          if (parseUnit(unit).policyId === policyId) isHoldingPolicy = true;
        }
        if (!isHoldingPolicy) {
          throw new Error(
            `Programmable input ${utxo.outputRef} of a third-party action doesn't hold policy ${policyId}`,
          );
        }
        const stakeCredential = unwrap(getAddressInfo(utxo.address, ctx)).stake;
        if (stakeCredential && isSameCredential(stakeCredential, registryNode.mintingLogicScript)) {
          throw new Error(
            `Programmable input ${utxo.outputRef} holds CIP-68 reference assets, which a third-party action can't move`,
          );
        }
        if (utxo.script || utxo.dataHash) {
          throw new Error(
            `Programmable input ${utxo.outputRef} has a reference script or a datum hash, which a third-party pair can't keep`,
          );
        }

        const assets: TxOutput["value"]["assets"] = [];
        for (const [unit, quantity] of quantityByUnit) {
          const takenQuantity = BigMath.min(quantity, takenUnits.get(unit) ?? 0n);
          addQuantity({ unit, quantity: -takenQuantity }, { quantityByUnit: takenUnits });
          if (takenQuantity === quantity) continue;
          const parsedUnit = parseUnit(unit);
          assets.push({
            policyId: parsedUnit.policyId,
            assetName: parsedUnit.assetName,
            quantity: quantity - takenQuantity,
          });
        }
        pairOutputs.push({
          address: utxo.address,
          value: { lovelace: utxo.value.lovelace, assets },
          inlineDatum: utxo.inlineDatum,
        });
      }

      for (const [unit, quantity] of takenUnits) {
        if (quantity > 0n) {
          throw new Error(
            `The inputs of the third-party action hold ${quantity} ${unit} less than it takes`,
          );
        }
      }
    }

    const [tokenConfig] = await ctx.dataProvider.fetchTokenConfigs([{ registryNode }]);
    assert(tokenConfig, `Can't find the token config of policy ${policyId}`);

    const enforcementRedeemers = buildEnforcementRedeemers(
      { registryNode, tokenConfig, hasBurn },
      ctx,
    );
    if (isErr(enforcementRedeemers)) return enforcementRedeemers;

    const output: ProgrammableAction = {
      spends: [],
      withdrawals: [],
      mints: [],
      referenceInputs: [],
      authorizers: [],
      // The third-party redeemer sets outputs_start_idx to 0
      outputs: [...pairOutputs, ...input.outputs],
    };
    addProgrammableSpends({ inputs, deployment }, { output });

    {
      addWithdrawal(
        {
          hash: deployment.programmableLogicGlobal.hash,
          redeemer: {
            value: "ThirdPartyAct" satisfies ProgrammableLogicGlobalRedeemer,
            shape: redeemerShapes.programmableLogicGlobal,
          },
        },
        { output },
      );
      addWithdrawal(
        {
          hash: deployment.thirdParty.hash,
          redeemer: {
            // The pairs are the first outputs
            value: {
              registry_node_idx: getReferenceInputIndex(registryNode.outputRef),
              outputs_start_idx: 0,
            } satisfies KeysToSnakeCase<WithIndexPlaceholders<ThirdPartyRedeemer>>,
            shape: redeemerShapes.thirdParty,
          },
        },
        { output },
      );
      addWithdrawal(
        {
          hash: deployment.enforcement.hash,
          redeemer: {
            value: snakeCaseKeys(enforcementRedeemers.enforcementRedeemer),
            shape: redeemerShapes.enforcement,
          },
        },
        { output },
      );
      if (enforcementRedeemers.mintingLogicScript) {
        addWithdrawal(
          {
            hash: enforcementRedeemers.mintingLogicScript.hash,
            redeemer: {
              value: snakeCaseKeys(enforcementRedeemers.mintingLogicScript.redeemer),
              shape: redeemerShapes.mintingLogic,
            },
          },
          { output },
        );
      }
      if (enforcementRedeemers.enforcer) addAuthorizer(enforcementRedeemers.enforcer, { output });
    }

    if (hasBurn) {
      addIssuance({ policyIds: [policyId], registryNodeByPolicyId, deployment }, { output });
    }

    completeOutput({ output });
    return output;
  } catch (error) {
    return err(error, "Failed to resolve the third-party action");
  }
}
