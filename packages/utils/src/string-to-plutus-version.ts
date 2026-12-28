import type { Result } from "trynot";
import z from "zod";

export const plutusVersions = ["v1", "v2", "v3"] as const;
export type PlutusVersion = (typeof plutusVersions)[number];

export const parsedPlutusScriptSchema = z.object({
  type: z.literal("plutus").describe("Plutus script."),
  version: z.enum(plutusVersions).describe("Plutus language version: v1, v2 or v3."),
  hash: z.string().describe("Script hash (56-char hex)."),
  cbor: z.string().describe("Compiled script as CBOR hex."),
});

export type SigScript = { type: "sig"; keyHash: string };
export type BeforeScript = { type: "before"; slot: number };
export type AfterScript = { type: "after"; slot: number };
export type AnyScript = { type: "any"; scripts: SimpleScriptJson[] };
export type AllScript = { type: "all"; scripts: SimpleScriptJson[] };
export type AtLeastScript = { type: "atLeast"; required: number; scripts: SimpleScriptJson[] };
export type SimpleScriptJson =
  | SigScript
  | BeforeScript
  | AfterScript
  | AnyScript
  | AllScript
  | AtLeastScript;

export const parsedSimpleScriptSchema = z.object({
  type: z.literal("simple").describe("Native script."),
  hash: z.string().describe("Script hash, i.e. the policy id (56-char hex)."),
  cbor: z.string().describe("Script as CBOR hex."),
  json: z
    .custom<SimpleScriptJson>()
    .describe(
      "Native-script JSON: type sig with keyHash, before or after with slot, all or any with scripts, atLeast with required and scripts.",
    ),
});

export const parsedScriptSchema = z.discriminatedUnion("type", [
  parsedPlutusScriptSchema,
  parsedSimpleScriptSchema,
]);

export type ParsedScript = z.infer<typeof parsedScriptSchema>;

export function stringToPlutusVersion(version: string | number | bigint): Result<PlutusVersion> {
  const versionStr = String(version);
  if (versionStr.endsWith("1")) {
    return "v1";
  }
  if (versionStr.endsWith("2")) {
    return "v2";
  }
  if (versionStr.endsWith("3")) {
    return "v3";
  }
  return new Error(`Invalid plutus version ${version}`);
}
