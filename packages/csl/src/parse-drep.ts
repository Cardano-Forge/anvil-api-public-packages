import { err } from "@ada-anvil/utils";
import { DRep } from "@emurgo/cardano-serialization-lib-nodejs-gc";

export function parseDrep(keyHash: string) {
  try {
    if (keyHash.startsWith("drep")) {
      return DRep.from_bech32(keyHash);
    }
    return DRep.from_hex(keyHash);
  } catch (error) {
    return err(error, `Failed to parse drep ${keyHash}`);
  }
}
