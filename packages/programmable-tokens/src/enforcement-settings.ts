import {
  type Network,
  type ParsedCredential,
  credentialDatumSchema,
  getCredentialDatum,
  getCredentialFromDatum,
} from "@ada-anvil/utils";
import { type Result, isErr } from "trynot";
import { z } from "zod";
import { type DatumShape, parseDatum, serializeDatum } from "./datum";
import { type DeploymentCtx, getDeployment } from "./deployment";
import { substdDefinitions } from "./substd-definitions";
import type { TokenConfig } from "./token-config";

const enforcementSettingsDatumSchema = z.object({
  enforcer: credentialDatumSchema.optional(),
});
type EnforcementSettingsDatum = z.infer<typeof enforcementSettingsDatumSchema>;

const enforcementSettingsDatumShape: DatumShape<EnforcementSettingsDatum> = {
  name: "enforcement settings datum",
  ref: "#/definitions/enforcement~1EnforcementSettings",
  definitions: substdDefinitions,
  schema: enforcementSettingsDatumSchema,
};

export type EnforcementSettings = {
  enforcer?: ParsedCredential;
};

export function parseEnforcementSettingsDatum(
  datumHex: string,
  ctx: { network: Network },
): Result<EnforcementSettings> {
  const datum = parseDatum({ datumHex, datumShape: enforcementSettingsDatumShape }, ctx);
  if (isErr(datum)) return datum;

  return { enforcer: getCredentialFromDatum(datum.enforcer) };
}

export function serializeEnforcementSettingsDatum(
  enforcementSettings: EnforcementSettings,
  ctx: { network: Network },
): Result<string> {
  const json: EnforcementSettingsDatum = {
    enforcer: getCredentialDatum(enforcementSettings.enforcer),
  };
  return serializeDatum({ json, datumShape: enforcementSettingsDatumShape }, ctx);
}

/** Without a settings entry, the token has no enforcer */
export function parseConfigEnforcementSettings(
  tokenConfig: Pick<TokenConfig, "settings">,
  ctx: DeploymentCtx<"enforcement">,
): Result<EnforcementSettings> {
  const settingsHex = tokenConfig.settings.find(
    ([hash]) => hash === getDeployment(ctx).enforcement.hash,
  )?.[1];
  if (!settingsHex) return {};

  return parseEnforcementSettingsDatum(settingsHex, ctx);
}
