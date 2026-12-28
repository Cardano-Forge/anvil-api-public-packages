import {
  resolveScriptWitnesses,
  resolveThirdPartyAction,
  selectProgrammableInputs,
} from "@ada-anvil/programmable-tokens";
import { unwrap } from "trynot";
import { buildTx } from "./build-tx";
import { ctx } from "./setup";

export async function buildEnforcerBurn(input: {
  enforcerAddress: string;
  holderAddress: string;
  policyId: string;
  assetName: string;
  quantity: bigint;
}): Promise<string> {
  const mintedUnits = new Map([[input.policyId + input.assetName, -input.quantity]]);

  const selection = unwrap(
    await selectProgrammableInputs({ owner: input.holderAddress, outputs: [], mintedUnits }, ctx),
  );
  const action = unwrap(
    await resolveThirdPartyAction(
      {
        inputs: selection.inputs,
        outputs: [],
        mintedUnits,
        registryNodeByPolicyId: selection.registryNodeByPolicyId,
      },
      ctx,
    ),
  );
  const resolvedAction = unwrap(await resolveScriptWitnesses({ action }, ctx));
  return buildTx({
    payer: input.enforcerAddress,
    action: resolvedAction,
    mintedUnits,
  });
}
