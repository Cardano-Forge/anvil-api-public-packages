import {
  type Network,
  type NetworkId,
  type ParsedCredential,
  type RequiredByKeys,
  getNetworkId,
} from "@ada-anvil/utils";
import {
  BaseAddress,
  CredKind,
  Credential as CslCredential,
  Ed25519KeyHash,
  EnterpriseAddress,
  RewardAddress,
  ScriptHash,
} from "@emurgo/cardano-serialization-lib-nodejs-gc";
import { assert } from "trynot";

export type CredentialInput = CslCredential | ParsedCredential;

export type BuildAddressInput = {
  payment?: CredentialInput;
  stake?: CredentialInput;
};

export type BuildAddressContext = {
  network: Network | NetworkId;
};

export function buildAddress(
  input: RequiredByKeys<BuildAddressInput, "payment" | "stake">,
  ctx: BuildAddressContext,
): BaseAddress;
export function buildAddress(
  input: RequiredByKeys<BuildAddressInput, "payment">,
  ctx: BuildAddressContext,
): EnterpriseAddress;
export function buildAddress(
  input: RequiredByKeys<BuildAddressInput, "stake">,
  ctx: BuildAddressContext,
): RewardAddress;
export function buildAddress(
  input: BuildAddressInput,
  ctx: BuildAddressContext,
): EnterpriseAddress | RewardAddress | BaseAddress;
export function buildAddress(
  input: BuildAddressInput,
  ctx: BuildAddressContext,
): EnterpriseAddress | RewardAddress | BaseAddress {
  const networkId = getNetworkId(ctx.network);

  if (input.payment && input.stake) {
    return BaseAddress.new(
      networkId,
      getCslFromCredential(input.payment),
      getCslFromCredential(input.stake),
    );
  }

  if (input.payment) {
    return EnterpriseAddress.new(networkId, getCslFromCredential(input.payment));
  }

  if (input.stake) {
    return RewardAddress.new(networkId, getCslFromCredential(input.stake));
  }

  throw new Error("Invalid input for building address");
}

export function getCslFromCredential(input: CredentialInput): CslCredential {
  if (!("type" in input)) {
    return input;
  }

  if (input.type === "key") {
    return CslCredential.from_keyhash(Ed25519KeyHash.from_hex(input.hash));
  }
  return CslCredential.from_scripthash(ScriptHash.from_hex(input.hash));
}

export function getCredentialFromCsl(credential: CslCredential): ParsedCredential {
  const type = credential.kind() === CredKind.Key ? "key" : "script";
  const hash =
    type === "key" ? credential.to_keyhash()?.to_hex() : credential.to_scripthash()?.to_hex();
  assert(hash);
  return { type, hash };
}
