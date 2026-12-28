import type { Network, NetworkId } from "@ada-anvil/utils";
import { err } from "@ada-anvil/utils";
import { Address } from "@emurgo/cardano-serialization-lib-nodejs-gc";
import { type Result, unwrap, unwrapOrUndefined } from "trynot";
import { extractPrimaryKeyHash } from "./extract-primary-key-hash";
import { extractStakeAddress } from "./extract-stake-address";
import { isScriptAddress } from "./is-script-address";
import { stakeAddressToHex } from "./stake-address-to-hex";

export type ParsedBech32Address = {
  address: Address;
  primaryKeyHash: string;
  isScript: boolean;
  stakeAddress?: Address;
  stakeKeyHash?: string;
};

export type ParseBech32AddressOpts = {
  network: Network | NetworkId;
};

export function parseBech32Address(
  bech32: string | undefined,
  opts: ParseBech32AddressOpts,
): Result<ParsedBech32Address> {
  if (typeof bech32 !== "string") {
    return new Error(`Invalid bech 32 address: ${bech32}`);
  }
  try {
    const address = Address.from_bech32(bech32);
    const primaryKeyHash = unwrap(extractPrimaryKeyHash(address));
    const stakeAddress = unwrapOrUndefined(extractStakeAddress(address, { network: opts.network }));
    const stakeKeyHash = unwrapOrUndefined(stakeAddressToHex(stakeAddress));
    const isScript = isScriptAddress(address);

    return {
      address,
      primaryKeyHash,
      stakeAddress,
      stakeKeyHash,
      isScript,
    };
  } catch (error) {
    return err(error, "Failed to parse bech32 address");
  }
}
