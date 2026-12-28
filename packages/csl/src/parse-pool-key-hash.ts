import { err } from "@ada-anvil/utils";
import { Ed25519KeyHash } from "@emurgo/cardano-serialization-lib-nodejs-gc";

export function parsePoolKeyHash(keyHash: string) {
  try {
    if (keyHash.startsWith("pool")) {
      return Ed25519KeyHash.from_bech32(keyHash);
    }
    return Ed25519KeyHash.from_bytes(Buffer.from(keyHash, "hex"));
  } catch (error) {
    return err(error, `Failed to parse pool key hash ${keyHash}`);
  }
}
