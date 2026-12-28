import { type KeysToCamelCase, type Network, camelCaseKeys, snakeCaseKeys } from "@ada-anvil/utils";
import { type Result, isErr } from "trynot";
import { z } from "zod";
import { configRefSchema } from "./core-rules";
import { type DatumShape, parseDatum, serializeDatum } from "./datum";
import { substdDefinitions } from "./substd-definitions";

const enforcementRedeemerSchema = z.object({
  protocol_params_index: z.coerce.number(),
  third_party_redeemer_index: z.coerce.number(),
  config: configRefSchema,
});
export type EnforcementRedeemer = KeysToCamelCase<z.infer<typeof enforcementRedeemerSchema>>;

const enforcementRedeemerShape: DatumShape<z.infer<typeof enforcementRedeemerSchema>> = {
  name: "enforcement redeemer",
  ref: "#/definitions/enforcement~1EnforcementRedeemer",
  definitions: substdDefinitions,
  schema: enforcementRedeemerSchema,
};

export function parseEnforcementRedeemer(
  redeemerHex: string,
  ctx: { network: Network },
): Result<EnforcementRedeemer> {
  const json = parseDatum({ datumHex: redeemerHex, datumShape: enforcementRedeemerShape }, ctx);
  if (isErr(json)) return json;
  return camelCaseKeys(json);
}

/** `$index` placeholders resolved */
export function serializeEnforcementRedeemer(
  enforcementRedeemer: EnforcementRedeemer,
  ctx: { network: Network },
): Result<string> {
  return serializeDatum(
    { json: snakeCaseKeys(enforcementRedeemer), datumShape: enforcementRedeemerShape },
    ctx,
  );
}
