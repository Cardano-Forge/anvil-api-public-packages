import { err } from "@ada-anvil/utils";
import { type Address, Credential } from "@emurgo/cardano-serialization-lib-nodejs-gc";
import type { Result } from "trynot";
import { type BuildAddressContext, buildAddress } from "./build-address";

type BuildUtxoAddressInput = {
  paymentCredential: string;
  stakeCredential?: string;
};

export function buildUtxoAddress(
  input: BuildUtxoAddressInput,
  ctx: BuildAddressContext,
): Result<Address> {
  try {
    const payment = Credential.from_hex(input.paymentCredential);

    let stake: Credential | undefined;
    if (input.stakeCredential) stake = Credential.from_hex(input.stakeCredential);

    return buildAddress({ payment, stake }, ctx).to_address();
  } catch (error) {
    return err(error, "Failed to build the utxo address");
  }
}
