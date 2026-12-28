import { err } from "@ada-anvil/utils";
import { type Address, RewardAddress } from "@emurgo/cardano-serialization-lib-nodejs-gc";
import type { Result } from "trynot";

export function stakeAddressToHex(address?: Address): Result<string> {
  if (!address) {
    return new Error("Missing address");
  }
  try {
    const rewardAddress = RewardAddress.from_address(address);
    if (!rewardAddress) {
      return new Error("Failed to extract reward from address");
    }
    const cred = rewardAddress.payment_cred();
    const stakeAddressHex = cred.to_keyhash()?.to_hex() ?? cred.to_scripthash()?.to_hex();
    if (!stakeAddressHex) {
      return new Error("Failed to extract stake from address");
    }
    return stakeAddressHex;
  } catch (error) {
    return err(error, "Failed to convert stake address to hex");
  }
}
