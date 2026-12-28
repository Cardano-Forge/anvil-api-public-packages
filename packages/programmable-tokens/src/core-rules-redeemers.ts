import {
  type IndexPlaceholder,
  type KeysToCamelCase,
  type Network,
  type OutputRef,
  type ParsedCredential,
  type WithIndexPlaceholders,
  encodePolicyLabel,
  err,
  getCredentialDatum,
  isSameCredential,
  parseOutputRef,
  parseUnit,
} from "@ada-anvil/utils";
import { type Result, isErr, unwrap } from "trynot";
import type { z } from "zod";
import {
  type CoreRulesRedeemer,
  isCheckedByCoreRules,
  type listProofsSchema,
  type proofIndicesSchema,
} from "./core-rules";
import { type Lists, parseConfigCoreRulesSettings } from "./core-rules-settings";
import type { DataProvider, WithOutputRef } from "./data-provider";
import type { DeploymentCtx } from "./deployment";
import { type ListEntry, getListEntryKey, getListNodeKey, isListEntryNode } from "./list";
import type { MintingLogicRedeemer } from "./minting-logic";
import { parseProgrammableUtxoOwner } from "./programmable-utxo-owner";
import type { RegistryNode } from "./registry-node";
import { type RejectionCode, type RejectionCtx, RejectionError } from "./rejection-error";
import type { TokenConfig } from "./token-config";

type CheckedPolicy = Extract<
  WithIndexPlaceholders<CoreRulesRedeemer["policies"][number]>,
  { __variant: "Checked" }
>["__data"];
type ListProofs = WithIndexPlaceholders<KeysToCamelCase<z.infer<typeof listProofsSchema>>>;
type ProofIndices = KeysToCamelCase<z.infer<typeof proofIndicesSchema>>;

export type CoreRulesUtxo = {
  stakeCredential: ParsedCredential;
  /** Inline datum CBOR */
  datumHex?: string;
  units: ReadonlyMap<string, bigint>;
};

type ParsedCoreRulesUtxo = {
  stakeCredential: ParsedCredential;
  owner: ParsedCredential;
  checkedPolicyIds: Set<string>;
};

export type BuildCoreRulesRedeemersInput = {
  /** Unregistered policies too, each with the registry node at or below it */
  registryNodeByPolicyId: ReadonlyMap<string, WithOutputRef<RegistryNode>>;
  tokenConfigByPolicyId: ReadonlyMap<string, WithOutputRef<TokenConfig>>;
  /** In transaction input order */
  inputs: CoreRulesUtxo[];
  /** In transaction output order */
  outputs: CoreRulesUtxo[];
  /** Net, negative for a burn */
  mintedUnits: ReadonlyMap<string, bigint>;
  /** POSIX ms */
  now: number;
};

export type BuildCoreRulesRedeemersOutput = {
  coreRulesRedeemer: WithIndexPlaceholders<CoreRulesRedeemer>;
  mintingLogicScripts: { hash: string; redeemer: WithIndexPlaceholders<MintingLogicRedeemer> }[];
  /** Only for spent policies */
  authorizingOwners: ParsedCredential[];
  minters: ParsedCredential[];
  transferRulesScripts: string[];
  /** Only for policies with a positive mint */
  mintRulesScripts: string[];
  /** POSIX ms */
  minValidFrom?: number;
  /** POSIX ms */
  maxValidUntil?: number;
};

type ListCheck = {
  lists: Lists;
  credentials: ParsedCredential[];
  listProofs: ListProofs[];
  deniedCode: RejectionCode;
  notAllowedCode: RejectionCode;
  allowExpiredCode: RejectionCode;
};

/**
 * @returns RejectionError when core rules or the minting logic would refuse the transaction, unless `ctx.shouldSkipRejectionChecks`
 * @returns Error on missing chain data or CIP-68 reference assets
 */
export async function buildCoreRulesRedeemers(
  input: BuildCoreRulesRedeemersInput,
  ctx: {
    dataProvider: Pick<DataProvider, "fetchListNodesAtOrBelow">;
  } & DeploymentCtx<"coreRules"> &
    RejectionCtx,
): Promise<Result<BuildCoreRulesRedeemersOutput, RejectionError | Error>> {
  try {
    const policyIds = Array.from(input.registryNodeByPolicyId.keys()).sort();

    const checkedPolicyIds = new Set<string>();
    for (const [policyId, registryNode] of input.registryNodeByPolicyId) {
      if (isCheckedByCoreRules({ policyId, registryNode }, ctx)) {
        checkedPolicyIds.add(policyId);
      }
    }
    const inputs = parseCoreRulesUtxos({ utxos: input.inputs, checkedPolicyIds }, ctx);
    if (isErr(inputs)) return inputs;
    const outputs = parseCoreRulesUtxos({ utxos: input.outputs, checkedPolicyIds }, ctx);
    if (isErr(outputs)) return outputs;

    const referenceAssetLabel = encodePolicyLabel(100);
    if (referenceAssetLabel instanceof Error) throw referenceAssetLabel;

    const mintedPolicyIds = new Set<string>();
    const burnedPolicyIds = new Set<string>();
    for (const [unit, quantity] of input.mintedUnits) {
      const parsedUnit = parseUnit(unit);
      if (!checkedPolicyIds.has(parsedUnit.policyId) || quantity === 0n) continue;
      if (parsedUnit.assetName.startsWith(referenceAssetLabel)) {
        throw new Error(
          `Minting or burning CIP-68 reference assets of core rules policy ${parsedUnit.policyId} is not supported yet`,
        );
      }
      if (quantity > 0n) {
        mintedPolicyIds.add(parsedUnit.policyId);
      } else {
        burnedPolicyIds.add(parsedUnit.policyId);
      }
    }

    const output: BuildCoreRulesRedeemersOutput = {
      coreRulesRedeemer: { policies: [] },
      mintingLogicScripts: [],
      authorizingOwners: [],
      minters: [],
      transferRulesScripts: [],
      mintRulesScripts: [],
    };
    const spentPolicyIds = new Set<string>();

    const listProofsRequests: {
      policyId: string;
      credential: ParsedCredential;
      listCheck: ListCheck;
      queries: { listId: string; key: string }[];
    }[] = [];
    for (const policyId of policyIds) {
      const registryNode = input.registryNodeByPolicyId.get(policyId);
      if (!registryNode) throw new Error(`Can't find the registry node of policy ${policyId}`);
      const registryNodeIndex = getReferenceInputIndex(registryNode.outputRef);
      if (!checkedPolicyIds.has(policyId)) {
        output.coreRulesRedeemer.policies.push({
          __variant: "Skipped",
          __data: { registryNodeIndex: registryNodeIndex },
        });
        continue;
      }

      const tokenConfig = input.tokenConfigByPolicyId.get(policyId);
      if (!tokenConfig) throw new Error(`Can't find the token config of policy ${policyId}`);

      const settings = unwrap(parseConfigCoreRulesSettings(tokenConfig, ctx));

      const sendingProofIndices = buildProofIndices({ utxos: inputs, policyId: policyId });
      const receivingProofIndices = buildProofIndices({ utxos: outputs, policyId: policyId });
      const isPolicySpent = sendingProofIndices.proofIndices.length > 0;

      for (const script of receivingProofIndices.scripts) {
        if (
          !ctx.shouldSkipRejectionChecks &&
          isSameCredential(script, registryNode.mintingLogicScript)
        ) {
          return new RejectionError({
            code: "receiving_script_invalid",
            message: `An output of policy ${policyId} is held by its minting logic, which holds only CIP-68 reference assets`,
            policyId: policyId,
          });
        }
      }

      if (isPolicySpent) {
        spentPolicyIds.add(policyId);
        for (const scriptHash of tokenConfig.transferRulesScripts) {
          if (!output.transferRulesScripts.includes(scriptHash)) {
            output.transferRulesScripts.push(scriptHash);
          }
        }
      }

      const checkedPolicy: CheckedPolicy = {
        registryNodeIndex: registryNodeIndex,
        config: {
          __variant: "ConfigInReferenceInputs",
          __data: { index: getReferenceInputIndex(tokenConfig.outputRef) },
        },
        ownersReceivingProofs: [],
        ownersSendingProofs: [],
        scriptsReceivingProofs: [],
        scriptsSendingProofs: [],
        inputs: sendingProofIndices.proofIndices,
        outputs: receivingProofIndices.proofIndices,
      };
      output.coreRulesRedeemer.policies.push({ __variant: "Checked", __data: checkedPolicy });

      const isMinted = mintedPolicyIds.has(policyId);
      if (isMinted || burnedPolicyIds.has(policyId)) {
        if (!tokenConfig.minter) {
          if (!ctx.shouldSkipRejectionChecks) {
            return new RejectionError({
              code: "minter_missing",
              message: `Policy ${policyId} has no minter`,
              policyId,
            });
          }
        } else {
          if (
            !ctx.shouldSkipRejectionChecks &&
            isMinted &&
            (isSameCredential(tokenConfig.minter, registryNode.transferLogicScript) ||
              isSameCredential(tokenConfig.minter, registryNode.thirdPartyLogicScript))
          ) {
            return new RejectionError({
              code: "minter_invalid",
              message: `The minter of policy ${policyId} is its transfer or third-party logic script, which can't mint`,
              policyId,
            });
          }

          addUniqueCredential({ credentials: output.minters, credential: tokenConfig.minter });
        }
        output.mintingLogicScripts.push({
          hash: registryNode.mintingLogicScript.hash,
          redeemer: {
            registryNode: {
              __variant: "RegistryNodeInReferenceInputs",
              __data: { index: registryNodeIndex },
            },
            config: checkedPolicy.config,
          },
        });
      }

      if (isMinted) {
        for (const scriptHash of tokenConfig.mintRulesScripts) {
          if (!output.mintRulesScripts.includes(scriptHash))
            output.mintRulesScripts.push(scriptHash);
        }
      }

      if (!ctx.shouldSkipRejectionChecks && isPolicySpent && settings.paused) {
        return new RejectionError({
          code: "paused",
          message: `Policy ${policyId} is paused`,
          policyId: policyId,
        });
      }

      if (isPolicySpent && settings.lock) {
        if (settings.lock.until !== undefined && input.now >= settings.lock.until) {
          output.minValidFrom = Math.max(
            output.minValidFrom ?? settings.lock.until,
            settings.lock.until,
          );
        } else if (settings.lock.from !== undefined && input.now < settings.lock.from) {
          output.maxValidUntil = Math.min(
            output.maxValidUntil ?? settings.lock.from,
            settings.lock.from,
          );
        } else {
          if (!ctx.shouldSkipRejectionChecks) {
            return new RejectionError({
              code: "locked",
              message: `Policy ${policyId} is locked`,
              policyId: policyId,
            });
          }
        }
      }

      const listChecks: ListCheck[] = [
        {
          lists: settings.ownersReceiving,
          credentials: receivingProofIndices.owners,
          listProofs: checkedPolicy.ownersReceivingProofs,
          deniedCode: "receiver_denied",
          notAllowedCode: "receiver_not_allowed",
          allowExpiredCode: "receiver_allow_expired",
        },
        {
          lists: settings.ownersSending,
          credentials: sendingProofIndices.owners,
          listProofs: checkedPolicy.ownersSendingProofs,
          deniedCode: "sender_denied",
          notAllowedCode: "sender_not_allowed",
          allowExpiredCode: "sender_allow_expired",
        },
        {
          lists: settings.scriptsReceiving,
          credentials: receivingProofIndices.scripts,
          listProofs: checkedPolicy.scriptsReceivingProofs,
          deniedCode: "receiving_script_denied",
          notAllowedCode: "receiving_script_not_allowed",
          allowExpiredCode: "receiving_script_allow_expired",
        },
        {
          lists: settings.scriptsSending,
          credentials: sendingProofIndices.scripts,
          listProofs: checkedPolicy.scriptsSendingProofs,
          deniedCode: "sending_script_denied",
          notAllowedCode: "sending_script_not_allowed",
          allowExpiredCode: "sending_script_allow_expired",
        },
      ];
      for (const listCheck of listChecks) {
        let allowListIds: string[] = [];
        if (listCheck.lists.allow !== "anyone") {
          allowListIds = listCheck.lists.allow;
        }

        for (const credential of listCheck.credentials) {
          const queries: { listId: string; key: string }[] = [];
          for (const listId of [...listCheck.lists.deny, ...allowListIds]) {
            queries.push({
              listId,
              key: unwrap(getListEntryKey({ listId, member: credential }, ctx)),
            });
          }
          listProofsRequests.push({ policyId: policyId, credential, listCheck, queries });
        }
      }
    }

    const listNodes = await ctx.dataProvider.fetchListNodesAtOrBelow(
      listProofsRequests.flatMap((request) => request.queries),
    );

    let listNodeIndex = 0;
    for (const request of listProofsRequests) {
      const credentialName = `${request.credential.type} ${request.credential.hash}`;
      const listProofs: ListProofs = {
        credential: getCredentialDatum(request.credential),
        denyProofs: [],
      };
      request.listCheck.listProofs.push(listProofs);

      let allowEntry: WithOutputRef<ListEntry> | undefined;
      let allowExpiresAt = input.now;
      let hasExpiredAllowEntry = false;
      for (const [queryIndex, query] of request.queries.entries()) {
        const listNode = listNodes[listNodeIndex++];
        if (listNode?.listId !== query.listId) {
          throw new Error(`Can't find the node of list ${query.listId} at or below ${query.key}`);
        }

        let listEntry: WithOutputRef<ListEntry> | undefined;
        if (isListEntryNode(listNode) && listNode.key === query.key) {
          listEntry = listNode;
        }
        if (!listEntry && (getListNodeKey(listNode) >= query.key || query.key >= listNode.next)) {
          throw new Error(
            `The node of list ${query.listId} at or below ${query.key} doesn't cover it`,
          );
        }

        if (queryIndex < request.listCheck.lists.deny.length) {
          if (!listEntry) {
            listProofs.denyProofs.push(getReferenceInputIndex(listNode.outputRef));
            continue;
          }

          if (listEntry.expiresAt === undefined || listEntry.expiresAt > input.now) {
            if (!ctx.shouldSkipRejectionChecks) {
              return new RejectionError({
                code: request.listCheck.deniedCode,
                message: `${credentialName} is denied by list ${query.listId} of policy ${request.policyId}`,
                policyId: request.policyId,
              });
            }
          } else {
            output.minValidFrom = Math.max(
              output.minValidFrom ?? listEntry.expiresAt,
              listEntry.expiresAt,
            );
          }

          listProofs.denyProofs.push(getReferenceInputIndex(listEntry.outputRef));
        } else if (listEntry) {
          const listEntryExpiresAt = listEntry.expiresAt ?? Number.POSITIVE_INFINITY;
          if (listEntryExpiresAt <= input.now) {
            hasExpiredAllowEntry = true;
          } else if (listEntryExpiresAt > allowExpiresAt) {
            allowEntry = listEntry;
            allowExpiresAt = listEntryExpiresAt;
          }
        }
      }

      if (request.listCheck.lists.allow === "anyone") continue;

      if (!allowEntry) {
        if (!ctx.shouldSkipRejectionChecks && hasExpiredAllowEntry) {
          return new RejectionError({
            code: request.listCheck.allowExpiredCode,
            message: `The allowlist entry of ${credentialName} for policy ${request.policyId} has expired`,
            policyId: request.policyId,
          });
        }
        if (!ctx.shouldSkipRejectionChecks) {
          return new RejectionError({
            code: request.listCheck.notAllowedCode,
            message: `${credentialName} is not allowed by the lists of policy ${request.policyId}`,
            policyId: request.policyId,
          });
        }
        continue;
      }

      listProofs.allowProof = getReferenceInputIndex(allowEntry.outputRef);
      if (allowEntry.expiresAt !== undefined) {
        output.maxValidUntil = Math.min(
          output.maxValidUntil ?? allowEntry.expiresAt,
          allowEntry.expiresAt,
        );
      }
    }

    for (const utxo of outputs) {
      if (
        utxo.stakeCredential.type !== "script" ||
        isSameCredential(utxo.owner, utxo.stakeCredential)
      ) {
        continue;
      }
      for (const policyId of utxo.checkedPolicyIds) {
        if (spentPolicyIds.has(policyId)) {
          addUniqueCredential({ credentials: output.authorizingOwners, credential: utxo.owner });
          break;
        }
      }
    }

    return output;
  } catch (error) {
    return err(error, "Failed to build the core rules redeemers");
  }
}

type ParseCoreRulesUtxosInput = {
  utxos: CoreRulesUtxo[];
  checkedPolicyIds: Set<string>;
};

function parseCoreRulesUtxos(
  input: ParseCoreRulesUtxosInput,
  ctx: { network: Network } & RejectionCtx,
): Result<ParsedCoreRulesUtxo[], RejectionError | Error> {
  const parsedUtxos: ParsedCoreRulesUtxo[] = [];
  for (const utxo of input.utxos) {
    const checkedPolicyIds = new Set<string>();
    for (const unit of utxo.units.keys()) {
      const policyId = parseUnit(unit).policyId;
      if (input.checkedPolicyIds.has(policyId)) checkedPolicyIds.add(policyId);
    }

    let owner = utxo.stakeCredential;
    if (checkedPolicyIds.size) {
      const programmableUtxoOwner = parseProgrammableUtxoOwner(
        { stakeCredential: utxo.stakeCredential, datumHex: utxo.datumHex },
        ctx,
      );
      if (isErr(programmableUtxoOwner)) return programmableUtxoOwner;
      owner = programmableUtxoOwner;
    }

    parsedUtxos.push({ stakeCredential: utxo.stakeCredential, owner, checkedPolicyIds });
  }
  return parsedUtxos;
}

type BuildProofIndicesOutput = {
  proofIndices: ProofIndices[];
  /** `ownerIndex` points into it */
  owners: ParsedCredential[];
  /** `scriptIndex` points into it */
  scripts: ParsedCredential[];
};

function buildProofIndices(input: {
  utxos: ParsedCoreRulesUtxo[];
  policyId: string;
}): BuildProofIndicesOutput {
  const output: BuildProofIndicesOutput = { proofIndices: [], owners: [], scripts: [] };
  for (const utxo of input.utxos) {
    if (!utxo.checkedPolicyIds.has(input.policyId)) continue;

    const ownerIndex = addUniqueCredential({ credentials: output.owners, credential: utxo.owner });
    let scriptIndex: number | undefined;
    if (utxo.stakeCredential.type === "script") {
      scriptIndex = addUniqueCredential({
        credentials: output.scripts,
        credential: utxo.stakeCredential,
      });
    }

    output.proofIndices.push({ ownerIndex: ownerIndex, scriptIndex: scriptIndex });
  }
  return output;
}

export function getReferenceInputIndex(outputRef: OutputRef): IndexPlaceholder {
  return { $index: { referenceInput: parseOutputRef(outputRef) } };
}

function addUniqueCredential(input: {
  credentials: ParsedCredential[];
  credential: ParsedCredential;
}): number {
  const credentialIndex = input.credentials.findIndex((credential) =>
    isSameCredential(credential, input.credential),
  );
  if (credentialIndex !== -1) return credentialIndex;
  return input.credentials.push(input.credential) - 1;
}
