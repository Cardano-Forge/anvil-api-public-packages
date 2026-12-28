import type { Network, NetworkId } from "@ada-anvil/utils";
import { type Result, isErr } from "trynot";
import { extractStakeAddress } from "./extract-stake-address";
import { parseAddress } from "./parse-address";
import { stakeAddressToHex } from "./stake-address-to-hex";

export function extractStakeHex(input: string, network: Network | NetworkId): Result<string> {
  const address = parseAddress(input, { network });
  if (isErr(address)) {
    return address;
  }

  const stakeAddress = extractStakeAddress(address, { network });
  if (isErr(stakeAddress)) {
    return stakeAddress;
  }

  return stakeAddressToHex(stakeAddress);
}
