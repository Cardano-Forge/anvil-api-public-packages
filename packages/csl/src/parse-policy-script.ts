import { type SimpleScriptJson, err } from "@ada-anvil/utils";
import {
  BigNum,
  Ed25519KeyHash,
  NativeScript,
  type NativeScriptJSON,
  NativeScripts,
  ScriptAll,
  ScriptAny,
  ScriptNOfK,
  ScriptPubkey,
  TimelockExpiry,
  TimelockStart,
} from "@emurgo/cardano-serialization-lib-nodejs-gc";
import { type Result, unwrap } from "trynot";

export function simpleScriptCslToJson(script: NativeScriptJSON): SimpleScriptJson {
  if ("ScriptPubkey" in script) {
    return { type: "sig", keyHash: script.ScriptPubkey.addr_keyhash };
  }
  if ("TimelockStart" in script) {
    return { type: "after", slot: Number(script.TimelockStart.slot) };
  }
  if ("TimelockExpiry" in script) {
    return { type: "before", slot: Number(script.TimelockExpiry.slot) };
  }
  if ("ScriptAll" in script) {
    return { type: "all", scripts: script.ScriptAll.native_scripts.map(simpleScriptCslToJson) };
  }
  if ("ScriptAny" in script) {
    return { type: "any", scripts: script.ScriptAny.native_scripts.map(simpleScriptCslToJson) };
  }
  return {
    type: "atLeast",
    scripts: script.ScriptNOfK.native_scripts.map(simpleScriptCslToJson),
    required: script.ScriptNOfK.n,
  };
}

export function simpleScriptJsonToCsl(script: SimpleScriptJson): Result<NativeScript> {
  try {
    switch (script.type) {
      case "sig": {
        return NativeScript.new_script_pubkey(
          ScriptPubkey.new(Ed25519KeyHash.from_bytes(Buffer.from(script.keyHash, "hex"))),
        );
      }
      case "after": {
        return NativeScript.new_timelock_start(
          TimelockStart.new_timelockstart(BigNum.from_str(String(script.slot))),
        );
      }
      case "before": {
        return NativeScript.new_timelock_expiry(
          TimelockExpiry.new_timelockexpiry(BigNum.from_str(String(script.slot))),
        );
      }
      case "all": {
        const allScripts = NativeScripts.new();
        for (const s of script.scripts) {
          allScripts.add(unwrap(simpleScriptJsonToCsl(s)));
        }
        return NativeScript.new_script_all(ScriptAll.new(allScripts));
      }
      case "any": {
        const anyScripts = NativeScripts.new();
        for (const s of script.scripts) {
          anyScripts.add(unwrap(simpleScriptJsonToCsl(s)));
        }
        return NativeScript.new_script_any(ScriptAny.new(anyScripts));
      }
      case "atLeast": {
        const atLeastScripts = NativeScripts.new();
        for (const s of script.scripts) {
          atLeastScripts.add(unwrap(simpleScriptJsonToCsl(s)));
        }
        return NativeScript.new_script_n_of_k(ScriptNOfK.new(script.required, atLeastScripts));
      }
    }
  } catch (error) {
    return err(error, "Failed to parse policy script");
  }
}
