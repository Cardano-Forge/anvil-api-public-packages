import { type KeysToCamelCase, type Network, camelCaseKeys, snakeCaseKeys } from "@ada-anvil/utils";
import { type Result, isErr } from "trynot";
import { z } from "zod";
import { configRefSchema } from "./core-rules";
import { type DatumShape, parseDatum, serializeDatum } from "./datum";
import { substdDefinitions } from "./substd-definitions";

const mintingLogicRedeemerSchema = z.object({
  registry_node: z.union([
    z.object({ index: z.coerce.number() }).transform((registryNode) => ({
      __variant: "RegistryNodeInReferenceInputs" as const,
      __data: registryNode,
    })),
    z.object({ output_index: z.coerce.number() }).transform((registryNode) => ({
      __variant: "RegistryNodeCreated" as const,
      __data: registryNode,
    })),
    z.object({ input_index: z.coerce.number() }).transform((registryNode) => ({
      __variant: "RegistryNodeUpdated" as const,
      __data: registryNode,
    })),
  ]),
  config: configRefSchema,
});
export type MintingLogicRedeemer = KeysToCamelCase<z.infer<typeof mintingLogicRedeemerSchema>>;

const mintingLogicRedeemerShape: DatumShape<z.infer<typeof mintingLogicRedeemerSchema>> = {
  name: "minting logic redeemer",
  ref: "#/definitions/minting_logic~1MintingLogicRedeemer",
  definitions: substdDefinitions,
  schema: mintingLogicRedeemerSchema,
};

export function parseMintingLogicRedeemer(
  redeemerHex: string,
  ctx: { network: Network },
): Result<MintingLogicRedeemer> {
  const json = parseDatum({ datumHex: redeemerHex, datumShape: mintingLogicRedeemerShape }, ctx);
  if (isErr(json)) return json;
  return camelCaseKeys(json);
}

/** `$index` placeholders resolved */
export function serializeMintingLogicRedeemer(
  mintingLogicRedeemer: MintingLogicRedeemer,
  ctx: { network: Network },
): Result<string> {
  return serializeDatum(
    { json: snakeCaseKeys(mintingLogicRedeemer), datumShape: mintingLogicRedeemerShape },
    ctx,
  );
}
