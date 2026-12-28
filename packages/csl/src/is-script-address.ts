import {
  type Address,
  BaseAddress,
  EnterpriseAddress,
} from "@emurgo/cardano-serialization-lib-nodejs-gc";

export function isScriptAddress(address: Address): boolean {
  const base = EnterpriseAddress.from_address(address) ?? BaseAddress.from_address(address);
  return !!base?.payment_cred().to_scripthash();
}
