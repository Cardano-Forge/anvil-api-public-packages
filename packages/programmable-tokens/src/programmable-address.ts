import { buildAddress, getAddressInfo } from "@ada-anvil/csl";
import { err } from "@ada-anvil/utils";
import { type Result, unwrap } from "trynot";
import { type DeploymentCtx, getDeployment } from "./deployment";

/**
 * Programmable logic base payment credential, stake credential = the credential that authorises a
 * spend of the given address: its stake key for a key payment + key stake address, its payment
 * credential otherwise
 */
export function buildProgrammableAddress(
  address: string,
  ctx: DeploymentCtx<"programmableLogicBase">,
): Result<string> {
  try {
    const programmableLogicBaseHash = getDeployment(ctx).programmableLogicBase.hash;
    const addressInfo = unwrap(getAddressInfo(address, ctx));
    if (
      addressInfo.payment.type === "script" &&
      addressInfo.payment.hash === programmableLogicBaseHash
    ) {
      return address;
    }

    let ownerCredential = addressInfo.payment;
    if (addressInfo.payment.type === "key" && addressInfo.stake?.type === "key") {
      ownerCredential = addressInfo.stake;
    }
    return buildAddress(
      { payment: { type: "script", hash: programmableLogicBaseHash }, stake: ownerCredential },
      ctx,
    )
      .to_address()
      .to_bech32();
  } catch (error) {
    return err(error, `Failed to build the programmable address of ${address}`);
  }
}
