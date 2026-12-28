import { err } from "@ada-anvil/utils";
import {
  type Address,
  BaseAddress,
  EnterpriseAddress,
  PointerAddress,
} from "@emurgo/cardano-serialization-lib-nodejs-gc";
import type { Result } from "trynot";

/** @returns The address' primary key hash in hex format */
export function extractPrimaryKeyHash(address: Address): Result<string> {
  try {
    const base =
      BaseAddress.from_address(address) ??
      EnterpriseAddress.from_address(address) ??
      PointerAddress.from_address(address);
    if (!base) {
      return new Error("Failed to base from address");
    }
    const cred = base.payment_cred();
    const primaryKeyHash = cred.to_keyhash()?.to_hex() ?? cred.to_scripthash()?.to_hex();
    if (!primaryKeyHash) {
      return new Error("Failed to extract primary key hash from address");
    }
    return primaryKeyHash;
  } catch (error) {
    return err(error, "Failed to extract primary key hash from address");
  }
}
