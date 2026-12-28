import {
  type Network,
  type ParsedCredential,
  credentialDatumSchema,
  err,
  getCredentialDatum,
  getCredentialFromDatum,
} from "@ada-anvil/utils";
import { type Result, isErr } from "trynot";
import { z } from "zod";
import { cip113Definitions } from "./cip113-definitions";
import type { DataProvider, WithOutputRef } from "./data-provider";
import { type DatumShape, parseDatum, serializeDatum } from "./datum";

// CIP-113 uses an empty verification key to forbid unfracking, and in each credential of the registry head
const registryCredentialDatumSchema = z.union([
  credentialDatumSchema,
  z.object({ __variant: z.literal("VerificationKey"), __data: z.literal("") }),
]);

const registryNodeDatumSchema = z.object({
  key: z.string(),
  next: z.string(),
  minting_logic_script: registryCredentialDatumSchema,
  transfer_logic_script: registryCredentialDatumSchema,
  third_party_logic_script: registryCredentialDatumSchema,
  unfracking_logic_script: registryCredentialDatumSchema,
  global_state_cs: z.string(),
});
type RegistryNodeDatum = z.infer<typeof registryNodeDatumSchema>;

const registryNodeDatumShape: DatumShape<RegistryNodeDatum> = {
  name: "registry node datum",
  ref: "#/definitions/registry_node~1RegistryNode",
  definitions: cip113Definitions,
  schema: registryNodeDatumSchema,
};

export type RegistryNode = {
  key: string;
  next: string;
  mintingLogicScript: ParsedCredential;
  transferLogicScript: ParsedCredential;
  thirdPartyLogicScript: ParsedCredential;
  unfrackingLogicScript: ParsedCredential;
  globalStateCs: string;
};

export function parseRegistryNodeDatum(
  datumHex: string,
  ctx: { network: Network },
): Result<RegistryNode> {
  const datum = parseDatum({ datumHex, datumShape: registryNodeDatumShape }, ctx);
  if (isErr(datum)) return datum;

  return {
    key: datum.key,
    next: datum.next,
    mintingLogicScript: getCredentialFromDatum(datum.minting_logic_script),
    transferLogicScript: getCredentialFromDatum(datum.transfer_logic_script),
    thirdPartyLogicScript: getCredentialFromDatum(datum.third_party_logic_script),
    unfrackingLogicScript: getCredentialFromDatum(datum.unfracking_logic_script),
    globalStateCs: datum.global_state_cs,
  };
}

export function serializeRegistryNodeDatum(
  registryNode: RegistryNode,
  ctx: { network: Network },
): Result<string> {
  const json: RegistryNodeDatum = {
    key: registryNode.key,
    next: registryNode.next,
    minting_logic_script: getCredentialDatum(registryNode.mintingLogicScript),
    transfer_logic_script: getCredentialDatum(registryNode.transferLogicScript),
    third_party_logic_script: getCredentialDatum(registryNode.thirdPartyLogicScript),
    unfracking_logic_script: getCredentialDatum(registryNode.unfrackingLogicScript),
    global_state_cs: registryNode.globalStateCs,
  };
  return serializeDatum({ json, datumShape: registryNodeDatumShape }, ctx);
}

/** `undefined` when the data provider has no node at or below the policy */
export type RegistryNodeByPolicyId = Map<string, WithOutputRef<RegistryNode> | undefined>;

export function isRegisteredPolicy(
  policyId: string,
  ctx: { registryNodeByPolicyId: RegistryNodeByPolicyId },
): boolean {
  return ctx.registryNodeByPolicyId.get(policyId)?.key === policyId;
}

/** @warn Adds the registry nodes it fetches to `input.registryNodeByPolicyId` */
export async function fetchMissingRegistryNodes(
  input: { policyIds: Iterable<string>; registryNodeByPolicyId: RegistryNodeByPolicyId },
  ctx: { dataProvider: Pick<DataProvider, "fetchRegistryNodesAtOrBelow"> },
): Promise<Result<void>> {
  try {
    const missingPolicyIds: string[] = [];
    for (const policyId of input.policyIds) {
      if (!input.registryNodeByPolicyId.has(policyId)) missingPolicyIds.push(policyId);
    }
    if (!missingPolicyIds.length) return;

    const registryNodes = await ctx.dataProvider.fetchRegistryNodesAtOrBelow(
      missingPolicyIds.map((policyId) => ({ key: policyId })),
    );
    for (const [policyIndex, policyId] of missingPolicyIds.entries()) {
      input.registryNodeByPolicyId.set(policyId, registryNodes[policyIndex]);
    }
  } catch (error) {
    return err(error, "Failed to resolve the CIP-113 registry nodes");
  }
}
