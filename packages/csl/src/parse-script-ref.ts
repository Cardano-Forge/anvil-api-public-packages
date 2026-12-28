import { type ParsedScript, stringToPlutusVersion } from "@ada-anvil/utils";
import type { ScriptRef } from "@emurgo/cardano-serialization-lib-nodejs-gc";
import { type Result, unwrap } from "trynot";
import { simpleScriptCslToJson } from "./parse-policy-script";

export function parseScriptRef(scriptRef: ScriptRef): Result<ParsedScript>;
export function parseScriptRef(scriptRef: undefined): Result<undefined>;
export function parseScriptRef(scriptRef: ScriptRef | undefined): Result<ParsedScript | undefined>;
export function parseScriptRef(scriptRef: ScriptRef | undefined): Result<ParsedScript | undefined> {
  if (!scriptRef) {
    return undefined;
  }

  const nativeScript = scriptRef.native_script();
  if (nativeScript) {
    return {
      type: "simple",
      hash: nativeScript.hash().to_hex(),
      cbor: nativeScript.to_hex(),
      json: simpleScriptCslToJson(nativeScript.to_js_value()),
    };
  }

  // biome-ignore lint/style/noNonNullAssertion: script ref is either native or plutus and we already checked the native case
  const plutusScript = scriptRef.plutus_script()!;
  const language = plutusScript.language_version();
  const version = unwrap(stringToPlutusVersion(language.to_js_value()));
  return {
    type: "plutus",
    version,
    hash: plutusScript.hash().to_hex(),
    cbor: Buffer.from(plutusScript.bytes()).toString("hex"),
  };
}
