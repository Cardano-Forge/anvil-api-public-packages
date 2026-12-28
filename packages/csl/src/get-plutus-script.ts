import type { PlutusVersion } from "@ada-anvil/utils";
import { PlutusScript } from "@emurgo/cardano-serialization-lib-nodejs-gc";

export function getPlutusScript(
  scriptHex: Buffer,
  version: PlutusVersion,
  scriptHash?: string,
): PlutusScript {
  switch (version) {
    case "v1": {
      const script = PlutusScript.new(scriptHex);
      if (!scriptHash || script.hash().to_hex() === scriptHash) {
        return script;
      }
      return PlutusScript.from_bytes(scriptHex);
    }
    case "v2": {
      const script = PlutusScript.new_v2(scriptHex);
      if (!scriptHash || script.hash().to_hex() === scriptHash) {
        return script;
      }
      return PlutusScript.from_bytes_v2(scriptHex);
    }
    case "v3": {
      const script = PlutusScript.new_v3(scriptHex);
      if (!scriptHash || script.hash().to_hex() === scriptHash) {
        return script;
      }
      return PlutusScript.from_bytes_v3(scriptHex);
    }
  }
}
