import * as CSL from "@emurgo/cardano-serialization-lib-nodejs-gc";
import { unwrap } from "trynot";
import { getCredentialFromCsl } from "./build-address";
import { type ResolveAddressInput, resolveAddress } from "./resolve-address";

export function getAddressCredentials(input: ResolveAddressInput) {
  const address = unwrap(resolveAddress(input));

  let paymentCredential: CSL.Credential | undefined;
  let stakeCredential: CSL.Credential | undefined;
  if (address instanceof CSL.EnterpriseAddress || address instanceof CSL.BaseAddress) {
    paymentCredential = address.payment_cred();
  }
  if (address instanceof CSL.BaseAddress) {
    stakeCredential = address.stake_cred();
  }
  if (address instanceof CSL.RewardAddress) {
    stakeCredential = address.payment_cred();
  }

  return {
    paymentCredential: paymentCredential ? getCredentialFromCsl(paymentCredential) : undefined,
    stakeCredential: stakeCredential ? getCredentialFromCsl(stakeCredential) : undefined,
  };
}
