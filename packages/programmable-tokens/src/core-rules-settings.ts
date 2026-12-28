import type { Network } from "@ada-anvil/utils";
import { type Result, isErr } from "trynot";
import { z } from "zod";
import { type DatumShape, parseDatum, serializeDatum } from "./datum";
import { type DeploymentCtx, getDeployment } from "./deployment";
import { substdDefinitions } from "./substd-definitions";
import type { TokenConfig } from "./token-config";

const listsDatumSchema = z.object({
  allow: z.union([z.array(z.string()), z.literal("Anyone")]),
  deny: z.array(z.string()),
});
type ListsDatum = z.infer<typeof listsDatumSchema>;

const coreRulesSettingsDatumSchema = z.object({
  paused: z.boolean(),
  lock: z
    .object({ from: z.coerce.number().optional(), until: z.coerce.number().optional() })
    .optional(),
  owners_receiving: listsDatumSchema,
  owners_sending: listsDatumSchema,
  scripts_receiving: listsDatumSchema,
  scripts_sending: listsDatumSchema,
});
type CoreRulesSettingsDatum = z.infer<typeof coreRulesSettingsDatumSchema>;

const coreRulesSettingsDatumShape: DatumShape<CoreRulesSettingsDatum> = {
  name: "core rules settings datum",
  ref: "#/definitions/core_rules~1CoreRulesSettings",
  definitions: substdDefinitions,
  schema: coreRulesSettingsDatumSchema,
};

export type Lists = {
  /** A credential in any of these lists passes */
  allow: "anyone" | string[];
  deny: string[];
};

export type CoreRulesSettings = {
  paused: boolean;
  /** POSIX ms */
  lock?: { from?: number; until?: number };
  ownersReceiving: Lists;
  ownersSending: Lists;
  scriptsReceiving: Lists;
  scriptsSending: Lists;
};

export class InvalidCoreRulesSettingsError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "InvalidCoreRulesSettingsError";
  }
}

function getListsFromDatum(datum: ListsDatum): Lists {
  if (datum.allow === "Anyone") return { allow: "anyone", deny: datum.deny };
  return { allow: datum.allow, deny: datum.deny };
}

function getListsDatum(lists: Lists): ListsDatum {
  if (lists.allow === "anyone") return { allow: "Anyone", deny: lists.deny };
  return { allow: lists.allow, deny: lists.deny };
}

export function parseCoreRulesSettingsDatum(
  datumHex: string,
  ctx: { network: Network },
): Result<CoreRulesSettings> {
  const datum = parseDatum({ datumHex, datumShape: coreRulesSettingsDatumShape }, ctx);
  if (isErr(datum)) return datum;

  return {
    paused: datum.paused,
    lock: datum.lock,
    ownersReceiving: getListsFromDatum(datum.owners_receiving),
    ownersSending: getListsFromDatum(datum.owners_sending),
    scriptsReceiving: getListsFromDatum(datum.scripts_receiving),
    scriptsSending: getListsFromDatum(datum.scripts_sending),
  };
}

/** @returns Error without core rules settings */
export function parseConfigCoreRulesSettings(
  tokenConfig: Pick<TokenConfig, "settings">,
  ctx: DeploymentCtx<"coreRules">,
): Result<CoreRulesSettings> {
  const settingsHex = tokenConfig.settings.find(
    ([hash]) => hash === getDeployment(ctx).coreRules.hash,
  )?.[1];
  if (!settingsHex) {
    return new Error("Failed to parse the core rules settings: the token config has none");
  }

  return parseCoreRulesSettingsDatum(settingsHex, ctx);
}

export function serializeCoreRulesSettingsDatum(
  coreRulesSettings: CoreRulesSettings,
  ctx: { network: Network },
): Result<string> {
  const json: CoreRulesSettingsDatum = {
    paused: coreRulesSettings.paused,
    lock: coreRulesSettings.lock,
    owners_receiving: getListsDatum(coreRulesSettings.ownersReceiving),
    owners_sending: getListsDatum(coreRulesSettings.ownersSending),
    scripts_receiving: getListsDatum(coreRulesSettings.scriptsReceiving),
    scripts_sending: getListsDatum(coreRulesSettings.scriptsSending),
  };
  return serializeDatum({ json, datumShape: coreRulesSettingsDatumShape }, ctx);
}

/** @returns InvalidCoreRulesSettingsError when the lock doesn't start before it ends, or receivers have allowlists and receiving scripts don't. Check it: ignoring it skips the validation */
export function validateCoreRulesSettings(
  coreRulesSettings: CoreRulesSettings,
): InvalidCoreRulesSettingsError | undefined {
  if (
    coreRulesSettings.lock?.from !== undefined &&
    coreRulesSettings.lock.until !== undefined &&
    coreRulesSettings.lock.from >= coreRulesSettings.lock.until
  ) {
    return new InvalidCoreRulesSettingsError("The lock must start before it ends");
  }

  if (
    coreRulesSettings.ownersReceiving.allow !== "anyone" &&
    coreRulesSettings.scriptsReceiving.allow === "anyone"
  ) {
    return new InvalidCoreRulesSettingsError(
      "scriptsReceiving.allow must be set when ownersReceiving.allow is set",
    );
  }
}
