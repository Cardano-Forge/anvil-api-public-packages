import {
  type ParsedCredential,
  type WithIndexPlaceholders,
  isSameCredential,
} from "@ada-anvil/utils";
import { type Result, isErr } from "trynot";
import { getReferenceInputIndex } from "./core-rules-redeemers";
import type { WithOutputRef } from "./data-provider";
import { type DeploymentCtx, getDeployment } from "./deployment";
import type { EnforcementRedeemer } from "./enforcement";
import { parseConfigEnforcementSettings } from "./enforcement-settings";
import type { MintingLogicRedeemer } from "./minting-logic";
import type { RegistryNode } from "./registry-node";
import { type RejectionCtx, RejectionError } from "./rejection-error";
import type { TokenConfig } from "./token-config";

export type BuildEnforcementRedeemersInput = {
  registryNode: WithOutputRef<RegistryNode>;
  tokenConfig: WithOutputRef<TokenConfig>;
  hasBurn: boolean;
};

export type BuildEnforcementRedeemersOutput = {
  enforcementRedeemer: WithIndexPlaceholders<EnforcementRedeemer>;
  /** Absent only when `ctx.shouldSkipRejectionChecks` skipped `enforcer_missing` */
  enforcer?: ParsedCredential;
  /** Only on a burn */
  mintingLogicScript?: { hash: string; redeemer: WithIndexPlaceholders<MintingLogicRedeemer> };
};

/**
 * @returns RejectionError when the third-party logic of the token is not the enforcement, or the
 * token has no enforcer or one that the enforcement refuses, unless `ctx.shouldSkipRejectionChecks`
 */
export function buildEnforcementRedeemers(
  input: BuildEnforcementRedeemersInput,
  ctx: DeploymentCtx<
    "programmableLogicGlobal" | "enforcement" | "thirdParty" | "protocolParamsRef"
  > &
    RejectionCtx,
): Result<BuildEnforcementRedeemersOutput, RejectionError | Error> {
  const deployment = getDeployment(ctx);

  if (
    !ctx.shouldSkipRejectionChecks &&
    !isSameCredential(input.registryNode.thirdPartyLogicScript, {
      type: "script",
      hash: deployment.enforcement.hash,
    })
  ) {
    return new RejectionError({
      code: "third_party_logic_invalid",
      message: `The third-party logic of policy ${input.registryNode.key} is not the substandard enforcement`,
      policyId: input.registryNode.key,
    });
  }

  const enforcementSettings = parseConfigEnforcementSettings(input.tokenConfig, ctx);
  if (isErr(enforcementSettings)) return enforcementSettings;
  if (!ctx.shouldSkipRejectionChecks && !enforcementSettings.enforcer) {
    return new RejectionError({
      code: "enforcer_missing",
      message: `Policy ${input.registryNode.key} has no enforcer`,
      policyId: input.registryNode.key,
    });
  }

  if (!ctx.shouldSkipRejectionChecks && enforcementSettings.enforcer) {
    for (const refusedEnforcer of [
      input.registryNode.mintingLogicScript,
      input.registryNode.transferLogicScript,
      input.registryNode.thirdPartyLogicScript,
      { type: "script", hash: deployment.thirdParty.hash },
      { type: "script", hash: deployment.programmableLogicGlobal.hash },
    ] satisfies ParsedCredential[]) {
      if (!isSameCredential(enforcementSettings.enforcer, refusedEnforcer)) continue;
      return new RejectionError({
        code: "enforcer_invalid",
        message: `The enforcer of policy ${input.registryNode.key} is ${refusedEnforcer.type} ${refusedEnforcer.hash}, which can't enforce`,
        policyId: input.registryNode.key,
      });
    }
  }

  const output: BuildEnforcementRedeemersOutput = {
    enforcementRedeemer: {
      protocolParamsIndex: getReferenceInputIndex(deployment.protocolParamsRef),
      thirdPartyRedeemerIndex: {
        $index: { redeemer: { withdrawal: deployment.thirdParty.hash } },
      },
      config: {
        __variant: "ConfigInReferenceInputs",
        __data: { index: getReferenceInputIndex(input.tokenConfig.outputRef) },
      },
    },
    enforcer: enforcementSettings.enforcer,
  };

  if (input.hasBurn) {
    output.mintingLogicScript = {
      hash: input.registryNode.mintingLogicScript.hash,
      redeemer: {
        registryNode: {
          __variant: "RegistryNodeInReferenceInputs",
          __data: { index: getReferenceInputIndex(input.registryNode.outputRef) },
        },
        config: output.enforcementRedeemer.config,
      },
    };
  }

  return output;
}
