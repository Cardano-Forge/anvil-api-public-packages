import {
  type Utxo,
  compareOutputRefs,
  findIndexPlaceholders,
  getAddressInfo,
  sortOutputRefs,
} from "@ada-anvil/csl";
import {
  type KeysToSnakeCase,
  type OutputRef,
  type ParsedCredential,
  type WithIndexPlaceholders,
  err,
  getOutputRef,
  isSameCredential,
  parseOutputRef,
  parseUnit,
  snakeCaseKeys,
} from "@ada-anvil/utils";
import { assert, type Result, isErr, unwrap } from "trynot";
import type {
  IssuanceLogicRedeemer,
  IssuanceMintRedeemer,
  ProgrammableLogicBaseRedeemer,
  ProgrammableLogicGlobalRedeemer,
  TransferRedeemer,
} from "./cip113-redeemers";
import { isCheckedByCoreRules } from "./core-rules";
import {
  type CoreRulesUtxo,
  buildCoreRulesRedeemers,
  getReferenceInputIndex,
} from "./core-rules-redeemers";
import type { DataProvider, WithOutputRef } from "./data-provider";
import { type Deployment, type DeploymentCtx, getDeployment } from "./deployment";
import type { Redeemer } from "./redeemer";
import { redeemerShapes, voidRedeemer } from "./redeemer-shapes";
import {
  type RegistryNode,
  type RegistryNodeByPolicyId,
  fetchMissingRegistryNodes,
  isRegisteredPolicy,
} from "./registry-node";
import type { RejectionCtx, RejectionError } from "./rejection-error";
import type { TxOutput } from "./select-programmable-inputs";
import type { TokenConfig } from "./token-config";
import { addQuantity, getQuantityByUnit } from "./units";

export type ScriptSpend = {
  outputRef: OutputRef;
  hash: string;
  redeemer: Redeemer;
};

export type ScriptWithdrawal = {
  hash: string;
  redeemer: Redeemer;
};

export type ScriptMint = {
  policyId: string;
  redeemer: Redeemer;
};

export type ResolveTransferActionInput = {
  /** The spent programmable UTxOs, in any order */
  inputs: Utxo[];
  /** In transaction output order */
  outputs: TxOutput[];
  /** Net, negative for a burn */
  mintedUnits?: Map<string, bigint>;
  /** POSIX ms */
  now: number;
  /** From `selectProgrammableInputs` of the same build. Only the missing policies are fetched */
  registryNodeByPolicyId?: RegistryNodeByPolicyId;
};

export type ProgrammableAction = {
  spends: ScriptSpend[];
  withdrawals: ScriptWithdrawal[];
  mints: ScriptMint[];
  /** Every output of the transaction, in order */
  outputs: TxOutput[];
  /** In ledger order */
  referenceInputs: OutputRef[];
  /** The owners, minters and enforcer. A key must sign. For a script, the caller adds a withdrawal with its own redeemer */
  authorizers: ParsedCredential[];
  /** POSIX ms */
  minValidFrom?: number;
  /** POSIX ms */
  maxValidUntil?: number;
};

export type ResolveTransferActionCtx = {
  dataProvider: Pick<
    DataProvider,
    "fetchRegistryNodesAtOrBelow" | "fetchListNodesAtOrBelow" | "fetchTokenConfigs"
  >;
} & DeploymentCtx<
  | "programmableLogicBase"
  | "programmableLogicGlobal"
  | "transfer"
  | "issuanceLogic"
  | "coreRules"
  | "protocolParamsRef"
> &
  RejectionCtx;

/**
 * The scripts, reference inputs, signers and validity interval of a transfer, a mint or a burn of
 * programmable tokens
 * @returns RejectionError when core rules or the minting logic would refuse the transaction, unless `ctx.shouldSkipRejectionChecks`
 * @returns Error when the outputs don't balance the inputs and the mint, when programmable units are at an address that is not programmable, when a programmable output has a datum hash or a reference script, or on a data provider failure
 */
export async function resolveTransferAction(
  input: ResolveTransferActionInput,
  ctx: ResolveTransferActionCtx,
): Promise<Result<ProgrammableAction, RejectionError | Error>> {
  try {
    const deployment = getDeployment(ctx);
    const registryNodeByPolicyId: RegistryNodeByPolicyId = new Map(input.registryNodeByPolicyId);

    const mintedUnits = input.mintedUnits ?? new Map<string, bigint>();
    const inputs = sortUtxos(input.inputs);
    const inputQuantityByUnits = inputs.map((utxo) => getQuantityByUnit(utxo.value));

    const spentPolicyIds = new Set<string>();
    const mintedPolicyIds = new Set<string>();
    {
      for (const quantityByUnit of inputQuantityByUnits) {
        for (const unit of quantityByUnit.keys()) spentPolicyIds.add(parseUnit(unit).policyId);
      }
      for (const [unit, quantity] of mintedUnits) {
        if (quantity !== 0n) mintedPolicyIds.add(parseUnit(unit).policyId);
      }
      const policyIds = new Set([...spentPolicyIds, ...mintedPolicyIds]);
      for (const output of input.outputs) {
        for (const asset of output.value.assets) policyIds.add(asset.policyId);
      }
      unwrap(await fetchMissingRegistryNodes({ policyIds, registryNodeByPolicyId }, ctx));
    }

    const coreRulesOutputs = unwrap(
      parseProgrammableOutputs({ outputs: input.outputs, registryNodeByPolicyId }, ctx),
    );

    {
      const surplusUnits = new Map<string, bigint>();
      for (const coreRulesOutput of coreRulesOutputs) {
        for (const [unit, quantity] of coreRulesOutput.units) {
          addQuantity({ unit, quantity }, { quantityByUnit: surplusUnits });
        }
      }
      for (const quantityByUnit of [...inputQuantityByUnits, mintedUnits]) {
        for (const [unit, quantity] of quantityByUnit) {
          if (!isRegisteredPolicy(parseUnit(unit).policyId, { registryNodeByPolicyId })) continue;
          addQuantity({ unit, quantity: -quantity }, { quantityByUnit: surplusUnits });
        }
      }
      for (const [unit, quantity] of surplusUnits) {
        if (quantity > 0n) {
          throw new Error(
            `The outputs hold ${quantity} ${unit} more than the inputs and mintedUnits`,
          );
        }
        if (quantity < 0n) {
          throw new Error(
            `The outputs hold ${-quantity} ${unit} less than the inputs and mintedUnits. Add the changeOutput of selectProgrammableInputs to them`,
          );
        }
      }
    }

    const output: ProgrammableAction = {
      spends: [],
      withdrawals: [],
      mints: [],
      outputs: input.outputs,
      referenceInputs: [],
      authorizers: [],
    };

    const mintedRegisteredPolicyIds: string[] = [];
    for (const policyId of mintedPolicyIds) {
      if (isRegisteredPolicy(policyId, { registryNodeByPolicyId })) {
        mintedRegisteredPolicyIds.push(policyId);
      }
    }
    mintedRegisteredPolicyIds.sort();
    if (!inputs.length && !mintedRegisteredPolicyIds.length) return output;

    const coreRulesInputs: CoreRulesUtxo[] = [];
    for (const [inputIndex, utxo] of inputs.entries()) {
      const stakeCredential = unwrap(getAddressInfo(utxo.address, ctx)).stake;
      assert(stakeCredential, `Programmable input ${utxo.outputRef} has no stake credential`);
      coreRulesInputs.push({
        stakeCredential,
        datumHex: utxo.inlineDatum,
        units: inputQuantityByUnits[inputIndex] ?? new Map(),
      });
    }

    if (inputs.length) {
      addProgrammableSpends({ inputs, deployment }, { output });

      const proofs: KeysToSnakeCase<WithIndexPlaceholders<TransferRedeemer>>["proofs"] = [];
      for (const policyId of Array.from(spentPolicyIds).sort()) {
        const registryNode = registryNodeByPolicyId.get(policyId);
        if (!registryNode || policyId >= registryNode.next) {
          throw new Error(`Can't find the CIP-113 registry node covering policy ${policyId}`);
        }

        const nodeIndex = getReferenceInputIndex(registryNode.outputRef);
        if (registryNode.key !== policyId) {
          proofs.push({ __variant: "TokenDoesNotExist", __data: { node_idx: nodeIndex } });
          continue;
        }
        if (registryNode.transferLogicScript.type !== "script") {
          throw new Error(
            `Transfer logic of programmable policy ${policyId} is a key credential, which is not supported`,
          );
        }
        proofs.push({ __variant: "TokenExists", __data: { node_idx: nodeIndex } });

        // The core rules chain withdraws from core rules with its own redeemer
        if (registryNode.transferLogicScript.hash === deployment.coreRules.hash) continue;
        addWithdrawal(
          { hash: registryNode.transferLogicScript.hash, redeemer: voidRedeemer },
          { output },
        );
      }

      addWithdrawal(
        {
          hash: deployment.programmableLogicGlobal.hash,
          redeemer: {
            value: "TransferAct" satisfies ProgrammableLogicGlobalRedeemer,
            shape: redeemerShapes.programmableLogicGlobal,
          },
        },
        { output },
      );
      addWithdrawal(
        {
          hash: deployment.transfer.hash,
          redeemer: {
            value: { proofs } satisfies KeysToSnakeCase<WithIndexPlaceholders<TransferRedeemer>>,
            shape: redeemerShapes.transfer,
          },
        },
        { output },
      );
    }

    addIssuance(
      { policyIds: mintedRegisteredPolicyIds, registryNodeByPolicyId, deployment },
      { output },
    );

    {
      const policyIds = new Set([...spentPolicyIds, ...mintedPolicyIds]);
      const checkedPolicies: { policyId: string; registryNode: WithOutputRef<RegistryNode> }[] = [];
      const coreRulesRegistryNodeByPolicyId = new Map<string, WithOutputRef<RegistryNode>>();
      for (const policyId of policyIds) {
        const registryNode = registryNodeByPolicyId.get(policyId);
        assert(registryNode, `The registry node of policy ${policyId} was not resolved`);
        coreRulesRegistryNodeByPolicyId.set(policyId, registryNode);
        if (isCheckedByCoreRules({ policyId, registryNode }, ctx)) {
          checkedPolicies.push({ policyId, registryNode });
        }
      }

      if (checkedPolicies.length) {
        const tokenConfigByPolicyId = new Map<string, WithOutputRef<TokenConfig>>();
        const tokenConfigs = await ctx.dataProvider.fetchTokenConfigs(checkedPolicies);
        for (const [policyIndex, checkedPolicy] of checkedPolicies.entries()) {
          const tokenConfig = tokenConfigs[policyIndex];
          if (tokenConfig) tokenConfigByPolicyId.set(checkedPolicy.policyId, tokenConfig);
        }

        const coreRulesRedeemers = await buildCoreRulesRedeemers(
          {
            registryNodeByPolicyId: coreRulesRegistryNodeByPolicyId,
            tokenConfigByPolicyId,
            inputs: coreRulesInputs,
            outputs: coreRulesOutputs,
            mintedUnits,
            now: input.now,
          },
          ctx,
        );
        if (isErr(coreRulesRedeemers)) return coreRulesRedeemers;

        addWithdrawal(
          {
            hash: deployment.coreRules.hash,
            redeemer: {
              value: snakeCaseKeys(coreRulesRedeemers.coreRulesRedeemer),
              shape: redeemerShapes.coreRules,
            },
          },
          { output },
        );
        for (const mintingLogicScript of coreRulesRedeemers.mintingLogicScripts) {
          addWithdrawal(
            {
              hash: mintingLogicScript.hash,
              redeemer: {
                value: snakeCaseKeys(mintingLogicScript.redeemer),
                shape: redeemerShapes.mintingLogic,
              },
            },
            { output },
          );
        }
        for (const scriptHash of [
          ...coreRulesRedeemers.transferRulesScripts,
          ...coreRulesRedeemers.mintRulesScripts,
        ]) {
          addWithdrawal({ hash: scriptHash, redeemer: voidRedeemer }, { output });
        }
        for (const credential of [
          ...coreRulesRedeemers.authorizingOwners,
          ...coreRulesRedeemers.minters,
        ]) {
          addAuthorizer(credential, { output });
        }
        output.minValidFrom = coreRulesRedeemers.minValidFrom;
        output.maxValidUntil = coreRulesRedeemers.maxValidUntil;
      }
    }

    for (const coreRulesInput of coreRulesInputs) {
      addAuthorizer(coreRulesInput.stakeCredential, { output });
    }

    completeOutput({ output });
    return output;
  } catch (error) {
    return err(error, "Failed to resolve the transfer action");
  }
}

/** In ledger order */
export function sortUtxos(utxos: Utxo[]): Utxo[] {
  return utxos.toSorted((first, second) =>
    compareOutputRefs(parseOutputRef(first.outputRef), parseOutputRef(second.outputRef)),
  );
}

/** Keeps the first redeemer of a hash */
export function addWithdrawal(
  withdrawal: ScriptWithdrawal,
  mut: { output: Pick<ProgrammableAction, "withdrawals"> },
): void {
  for (const existingWithdrawal of mut.output.withdrawals) {
    if (existingWithdrawal.hash === withdrawal.hash) return;
  }
  mut.output.withdrawals.push(withdrawal);
}

export function addAuthorizer(
  credential: ParsedCredential,
  mut: { output: Pick<ProgrammableAction, "authorizers"> },
): void {
  for (const authorizer of mut.output.authorizers) {
    if (isSameCredential(authorizer, credential)) return;
  }
  mut.output.authorizers.push(credential);
}

/** Drops the script authorizers that already have a withdrawal, and lists the referenced inputs */
export function completeOutput(mut: { output: ProgrammableAction }): void {
  const withdrawalHashes = new Set<string>();
  for (const withdrawal of mut.output.withdrawals) withdrawalHashes.add(withdrawal.hash);
  const authorizers: ParsedCredential[] = [];
  for (const authorizer of mut.output.authorizers) {
    if (authorizer.type === "script" && withdrawalHashes.has(authorizer.hash)) continue;
    authorizers.push(authorizer);
  }
  mut.output.authorizers = authorizers;

  const referenceInputs = new Set<OutputRef>(mut.output.referenceInputs);
  for (const scriptInteraction of [
    ...mut.output.spends,
    ...mut.output.withdrawals,
    ...mut.output.mints,
  ]) {
    for (const found of unwrap(
      findIndexPlaceholders({ value: scriptInteraction.redeemer.value }),
    )) {
      if ("referenceInput" in found.placeholder.$index) {
        referenceInputs.add(getOutputRef(found.placeholder.$index.referenceInput));
      }
    }
  }
  mut.output.referenceInputs = sortOutputRefs(Array.from(referenceInputs));
}

/** @returns Error when the outputs don't balance the inputs and the mint, when programmable units are at an address that is not programmable, or when a programmable output has a datum hash or a reference script */
export function parseProgrammableOutputs(
  input: { outputs: TxOutput[]; registryNodeByPolicyId: RegistryNodeByPolicyId },
  ctx: DeploymentCtx<"programmableLogicBase">,
): Result<CoreRulesUtxo[]> {
  try {
    const programmableLogicBaseHash = getDeployment(ctx).programmableLogicBase.hash;
    const coreRulesOutputs: CoreRulesUtxo[] = [];
    for (const [outputIndex, output] of input.outputs.entries()) {
      const registeredUnits = new Map<string, bigint>();
      for (const [unit, quantity] of getQuantityByUnit(output.value)) {
        if (quantity <= 0n) continue;
        if (!isRegisteredPolicy(parseUnit(unit).policyId, input)) continue;
        registeredUnits.set(unit, quantity);
      }

      const addressInfo = getAddressInfo(output.address, ctx);
      if (isErr(addressInfo) || addressInfo.payment.hash !== programmableLogicBaseHash) {
        if (registeredUnits.size) {
          throw new Error(
            `Output ${outputIndex} holds programmable units at ${output.address}, which is not a programmable address`,
          );
        }
        continue;
      }
      if (output.dataHash || output.script) {
        throw new Error(
          `Programmable output ${outputIndex} has a datum hash or a reference script, which the programmable logic refuses`,
        );
      }
      assert(addressInfo.stake, `Programmable output ${outputIndex} has no stake credential`);
      coreRulesOutputs.push({
        stakeCredential: addressInfo.stake,
        datumHex: output.inlineDatum,
        units: registeredUnits,
      });
    }
    return coreRulesOutputs;
  } catch (error) {
    return err(error, "Failed to read the programmable outputs");
  }
}

type AddProgrammableSpendsInput = {
  /** In ledger order */
  inputs: Utxo[];
  deployment: Pick<
    Deployment,
    "programmableLogicBase" | "programmableLogicGlobal" | "protocolParamsRef"
  >;
};

export function addProgrammableSpends(
  input: AddProgrammableSpendsInput,
  mut: { output: Pick<ProgrammableAction, "spends"> },
): void {
  for (const utxo of input.inputs) {
    mut.output.spends.push({
      outputRef: utxo.outputRef,
      hash: input.deployment.programmableLogicBase.hash,
      redeemer: {
        value: {
          params_idx: getReferenceInputIndex(input.deployment.protocolParamsRef),
          wdrl_idx: { $index: { withdrawal: input.deployment.programmableLogicGlobal.hash } },
        } satisfies KeysToSnakeCase<WithIndexPlaceholders<ProgrammableLogicBaseRedeemer>>,
        shape: redeemerShapes.programmableLogicBase,
      },
    });
  }
}

type AddIssuanceInput = {
  /** The registered policies with a non-zero mint, sorted */
  policyIds: string[];
  registryNodeByPolicyId: RegistryNodeByPolicyId;
  deployment: Pick<Deployment, "issuanceLogic" | "protocolParamsRef">;
};

/** Mints through the issuance policies, proved against the registry */
export function addIssuance(
  input: AddIssuanceInput,
  mut: { output: Pick<ProgrammableAction, "mints" | "withdrawals"> },
): void {
  if (!input.policyIds.length) return;

  const issuanceProofs: KeysToSnakeCase<WithIndexPlaceholders<IssuanceLogicRedeemer>> = [];
  for (const policyId of input.policyIds) {
    const registryNode = input.registryNodeByPolicyId.get(policyId);
    assert(registryNode, `The registry node of policy ${policyId} was not resolved`);
    issuanceProofs.push([
      policyId,
      { __variant: "RefInput", __data: { index: getReferenceInputIndex(registryNode.outputRef) } },
    ]);
    mut.output.mints.push({
      policyId,
      redeemer: {
        value: {
          params_idx: getReferenceInputIndex(input.deployment.protocolParamsRef),
        } satisfies KeysToSnakeCase<WithIndexPlaceholders<IssuanceMintRedeemer>>,
        shape: redeemerShapes.issuanceMint,
      },
    });
  }
  addWithdrawal(
    {
      hash: input.deployment.issuanceLogic.hash,
      redeemer: { value: issuanceProofs, shape: redeemerShapes.issuanceLogic },
    },
    mut,
  );
}
