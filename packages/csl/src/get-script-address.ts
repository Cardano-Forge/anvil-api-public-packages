import { type Network, type NetworkId, err, getNetworkId } from "@ada-anvil/utils";
import {
  BaseAddress,
  Credential,
  Ed25519KeyHash,
  EnterpriseAddress,
  ScriptHash,
} from "@emurgo/cardano-serialization-lib-nodejs-gc";
import type { Result } from "trynot";

export type GetScriptAddressOpts = {
  network: Network | NetworkId;
};

export function getScriptAddress(
  input: { hash: string; stake: string },
  opts: GetScriptAddressOpts,
): Result<BaseAddress>;
export function getScriptAddress(
  input: { hash: string; stake?: never },
  opts: GetScriptAddressOpts,
): Result<EnterpriseAddress>;
export function getScriptAddress(
  input: { hash: string; stake?: string },
  opts: GetScriptAddressOpts,
): Result<BaseAddress | EnterpriseAddress>;
export function getScriptAddress(
  input: { hash: string; stake?: string },
  opts: GetScriptAddressOpts,
): Result<BaseAddress | EnterpriseAddress> {
  try {
    const network = getNetworkId(opts.network);
    const payment = Credential.from_scripthash(ScriptHash.from_hex(input.hash));
    if (input.stake) {
      const stake = Credential.from_keyhash(Ed25519KeyHash.from_hex(input.stake));
      return BaseAddress.new(network, payment, stake);
    }
    return EnterpriseAddress.new(network, payment);
  } catch (error) {
    return err(error, `Unable to build address for script ${input.hash}`);
  }
}
