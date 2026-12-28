import { PublicKey } from "@emurgo/cardano-serialization-lib-nodejs-gc";
import type { Result } from "trynot";

/**
 * Computes the blake2b-224 hash of a public key.
 * Handles both 32-byte and 64-byte (extended) public keys.
 *
 * @param publicKeyHex - Public key as hex string (32 or 64 bytes)
 * @returns Key hash as hex string (28 bytes / 56 chars) or Error
 */
export function hashPublicKey(publicKeyHex: string): Result<string> {
  try {
    const bytes = Buffer.from(publicKeyHex, "hex");
    const keyBytes = bytes.length === 64 ? bytes.subarray(0, 32) : bytes;

    if (keyBytes.length !== 32) {
      return new Error(`Invalid public key length: expected 32 or 64 bytes, got ${bytes.length}`);
    }

    return PublicKey.from_bytes(keyBytes).hash().to_hex();
  } catch (error) {
    return error instanceof Error ? error : new Error(String(error));
  }
}
