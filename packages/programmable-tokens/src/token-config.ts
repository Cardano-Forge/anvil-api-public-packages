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
import { substdDefinitions } from "./substd-definitions";

const tokenConfigDatumSchema = z.object({
  admin: credentialDatumSchema,
  minter: credentialDatumSchema.optional(),
  mint_rules_scripts: z.array(z.string()),
  transfer_rules_scripts: z.array(z.string()),
  settings: z.array(z.tuple([z.string(), z.string()])),
});
type TokenConfigDatum = z.infer<typeof tokenConfigDatumSchema>;

const tokenConfigDatumShape: DatumShape<TokenConfigDatum> = {
  name: "token config datum",
  ref: "#/definitions/types~1ConfigDatum",
  definitions: substdDefinitions,
  schema: tokenConfigDatumSchema,
};

export type TokenConfig = {
  admin: ParsedCredential;
  /** Required to mint or burn */
  minter?: ParsedCredential;
  mintRulesScripts: string[];
  transferRulesScripts: string[];
  /** `[scriptHash, cborHex]`, sorted by script hash */
  settings: [string, string][];
};

export function parseTokenConfigDatum(
  datumHex: string,
  ctx: { network: Network },
): Result<TokenConfig> {
  const datum = parseDatum({ datumHex, datumShape: tokenConfigDatumShape }, ctx);
  if (isErr(datum)) return datum;

  return {
    admin: getCredentialFromDatum(datum.admin),
    minter: getCredentialFromDatum(datum.minter),
    mintRulesScripts: datum.mint_rules_scripts,
    transferRulesScripts: datum.transfer_rules_scripts,
    settings: datum.settings,
  };
}

export function serializeTokenConfigDatum(
  tokenConfig: TokenConfig,
  ctx: { network: Network },
): Result<string> {
  const json: TokenConfigDatum = {
    admin: getCredentialDatum(tokenConfig.admin),
    minter: getCredentialDatum(tokenConfig.minter),
    mint_rules_scripts: tokenConfig.mintRulesScripts,
    transfer_rules_scripts: tokenConfig.transferRulesScripts,
    settings: tokenConfig.settings,
  };
  return serializeDatum({ json, datumShape: tokenConfigDatumShape }, ctx);
}
