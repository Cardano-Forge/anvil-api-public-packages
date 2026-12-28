import type { Cipher } from "@ada-anvil/utils";
import { err } from "@ada-anvil/utils";
import { PrivateKey } from "@emurgo/cardano-serialization-lib-nodejs-gc";
import type { Result } from "trynot";

export function parsePrivateKey(cipher: Cipher, privateKey: string): Result<PrivateKey> {
  try {
    return PrivateKey.from_normal_bytes(Buffer.from(cipher.decrypt(privateKey), "hex"));
  } catch (error) {
    if (privateKey.length === 64) {
      return PrivateKey.from_normal_bytes(Buffer.from(privateKey, "hex"));
    }
    if (privateKey.length === 128) {
      return PrivateKey.from_extended_bytes(Buffer.from(privateKey, "hex"));
    }
    return err(error, "Failed to parse private key");
  }
}
