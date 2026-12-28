import { type Network, type NetworkId, err, getNetworkId } from "@ada-anvil/utils";
import { Address, ByronAddress } from "@emurgo/cardano-serialization-lib-nodejs-gc";
import type { Result } from "trynot";

export type ParseAddressOpts = {
  network: Network | NetworkId;
};

const strippedStakeHexLength = 56;

export function parseAddress(str: string, opts: ParseAddressOpts): Result<Address> {
  try {
    return Address.from_bech32(str);
  } catch {
    try {
      const hex = Buffer.from(str, "hex");
      return Address.from_bytes(hex);
    } catch (error) {
      if (str.length === strippedStakeHexLength) {
        // Retry with stake address header
        return parseAddress(`e${getNetworkId(opts.network)}${str}`, opts);
      }

      try {
        const byronAddress = ByronAddress.from_base58(str);
        return byronAddress.to_address();
      } catch {
        return err(error, `Unparsable address: ${str}`);
      }
    }
  }
}
