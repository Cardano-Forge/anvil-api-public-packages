import type { Network, NetworkId } from "@ada-anvil/utils";
import { err, getNetworkId } from "@ada-anvil/utils";
import {
  type Address,
  BaseAddress,
  RewardAddress,
} from "@emurgo/cardano-serialization-lib-nodejs-gc";
import type { Result } from "trynot";

export type ExtractStakeAddressOpts = {
  network: Network | NetworkId;
};

/** @returns The address' stake address as an `Address` instance */
export function extractStakeAddress(
  address: Address,
  opts: ExtractStakeAddressOpts,
): Result<Address> {
  try {
    const base = BaseAddress.from_address(address);

    let rewardAddress: RewardAddress | undefined;
    if (base) {
      rewardAddress = RewardAddress.new(getNetworkId(opts.network), base.stake_cred());
    } else {
      rewardAddress = RewardAddress.from_address(address);
    }

    if (!rewardAddress) {
      return new Error("Failed to extract reward address");
    }

    return rewardAddress.to_address();
  } catch (error) {
    return err(error, "Failed to extract stake address");
  }
}
