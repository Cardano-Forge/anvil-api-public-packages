import { type Network, type NetworkId, parsedCredentialSchema } from "@ada-anvil/utils";
import {
  type Address,
  BaseAddress,
  EnterpriseAddress,
} from "@emurgo/cardano-serialization-lib-nodejs-gc";
import { type Result, parseError, unwrap } from "trynot";
import { z } from "zod";
import { parseAddress } from "./parse-address";

export const addressInfoSchema = z.object({
  payment: parsedCredentialSchema.describe("Payment credential of the address."),
  stake: parsedCredentialSchema
    .describe("Stake credential; absent for enterprise addresses.")
    .optional(),
});
export type AddressInfo = z.infer<typeof addressInfoSchema>;

export function getAddressInfo(
  address: Address | string,
  ctx: { network: Network | NetworkId },
): Result<AddressInfo> {
  try {
    const parsed = typeof address === "string" ? unwrap(parseAddress(address, ctx)) : address;

    const base = BaseAddress.from_address(parsed) ?? EnterpriseAddress.from_address(parsed);
    if (!base) {
      return new Error("Invalid address");
    }

    const paymentCred = base.payment_cred();

    const paymentHash = paymentCred.to_keyhash()?.to_hex() ?? paymentCred.to_scripthash()?.to_hex();
    if (!paymentHash) {
      return new Error("Failed to extract payment hash from address");
    }

    const res: AddressInfo = {
      payment: {
        type: paymentCred.has_script_hash() ? "script" : "key",
        hash: paymentHash,
      },
    };

    const stakeCred = base instanceof BaseAddress ? base.stake_cred() : undefined;
    if (!stakeCred) {
      return res;
    }

    const stakeHash = stakeCred.to_keyhash()?.to_hex() ?? stakeCred.to_scripthash()?.to_hex();
    if (!stakeHash) {
      return new Error("Failed to extract stake hash from address");
    }

    res.stake = {
      type: stakeCred.has_script_hash() ? "script" : "key",
      hash: stakeHash,
    };

    return res;
  } catch (error) {
    return parseError(error);
  }
}
