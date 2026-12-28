import {
  type TxOutput,
  buildProgrammableAddress,
  resolveScriptWitnesses,
  resolveThirdPartyAction,
  selectProgrammableInputs,
} from "@ada-anvil/programmable-tokens";
import { unwrap } from "trynot";
import { buildTx } from "./build-tx";
import { ctx } from "./setup";

export async function buildSeize(input: {
  enforcerAddress: string;
  holderAddress: string;
  receiverAddress: string;
  policyId: string;
  assetName: string;
  quantity: bigint;
}): Promise<string> {
  const outputs: TxOutput[] = [
    {
      address: unwrap(buildProgrammableAddress(input.receiverAddress, ctx)),
      value: {
        lovelace: 0n,
        assets: [
          { policyId: input.policyId, assetName: input.assetName, quantity: input.quantity },
        ],
      },
    },
  ];

  const selection = unwrap(
    await selectProgrammableInputs({ owner: input.holderAddress, outputs }, ctx),
  );
  const action = unwrap(
    await resolveThirdPartyAction(
      {
        inputs: selection.inputs,
        outputs,
        registryNodeByPolicyId: selection.registryNodeByPolicyId,
      },
      ctx,
    ),
  );
  const resolvedAction = unwrap(await resolveScriptWitnesses({ action }, ctx));
  return buildTx({
    payer: input.enforcerAddress,
    action: resolvedAction,
  });
}
