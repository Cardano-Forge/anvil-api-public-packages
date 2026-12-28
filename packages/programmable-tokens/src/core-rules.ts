import {
  type KeysToCamelCase,
  type Network,
  camelCaseKeys,
  credentialDatumSchema,
  omit,
  snakeCaseKeys,
} from "@ada-anvil/utils";
import { type Result, isErr } from "trynot";
import { z } from "zod";
import { type DatumShape, parseDatum, serializeDatum } from "./datum";
import { type DeploymentCtx, getDeployment } from "./deployment";
import type { RegistryNode } from "./registry-node";
import { substdDefinitions } from "./substd-definitions";

// parseData flattens variant fields beside `__variant` and drops `__variant` when one variant fits
export const configRefSchema = z
  .object({
    __variant: z.enum(["ConfigInReferenceInputs", "ConfigInInputs"]),
    index: z.coerce.number(),
  })
  .transform((configRef) => ({
    __variant: configRef.__variant,
    __data: { index: configRef.index },
  }));

export const listProofsSchema = z.object({
  credential: credentialDatumSchema,
  deny_proofs: z.array(z.coerce.number()),
  allow_proof: z.coerce.number().optional(),
});

export const proofIndicesSchema = z.object({
  owner_index: z.coerce.number(),
  script_index: z.coerce.number().optional(),
});

const coreRulesRedeemerSchema = z.object({
  policies: z.array(
    z.union([
      z
        .object({
          __variant: z.literal("Checked"),
          registry_node_index: z.coerce.number(),
          config: configRefSchema,
          owners_receiving_proofs: z.array(listProofsSchema),
          owners_sending_proofs: z.array(listProofsSchema),
          scripts_receiving_proofs: z.array(listProofsSchema),
          scripts_sending_proofs: z.array(listProofsSchema),
          inputs: z.array(proofIndicesSchema),
          outputs: z.array(proofIndicesSchema),
        })
        .transform((policy) => ({
          __variant: policy.__variant,
          __data: omit(policy, ["__variant"]),
        })),
      z
        .object({ registry_node_index: z.coerce.number() })
        .transform((policy) => ({ __variant: "Skipped" as const, __data: policy })),
    ]),
  ),
});
export type CoreRulesRedeemer = KeysToCamelCase<z.infer<typeof coreRulesRedeemerSchema>>;

const coreRulesRedeemerShape: DatumShape<z.infer<typeof coreRulesRedeemerSchema>> = {
  name: "core rules redeemer",
  ref: "#/definitions/core_rules~1CoreRulesRedeemer",
  definitions: substdDefinitions,
  schema: coreRulesRedeemerSchema,
};

export function parseCoreRulesRedeemer(
  redeemerHex: string,
  ctx: { network: Network },
): Result<CoreRulesRedeemer> {
  const json = parseDatum({ datumHex: redeemerHex, datumShape: coreRulesRedeemerShape }, ctx);
  if (isErr(json)) return json;
  return camelCaseKeys(json);
}

/** `$index` placeholders resolved */
export function serializeCoreRulesRedeemer(
  coreRulesRedeemer: CoreRulesRedeemer,
  ctx: { network: Network },
): Result<string> {
  return serializeDatum(
    { json: snakeCaseKeys(coreRulesRedeemer), datumShape: coreRulesRedeemerShape },
    ctx,
  );
}

/** True when the policy is registered with core rules as transfer logic */
export function isCheckedByCoreRules(
  input: { policyId: string; registryNode: RegistryNode },
  ctx: DeploymentCtx<"coreRules">,
): boolean {
  return (
    input.registryNode.key === input.policyId &&
    input.registryNode.transferLogicScript.type === "script" &&
    input.registryNode.transferLogicScript.hash === getDeployment(ctx).coreRules.hash
  );
}
