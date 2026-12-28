import {
  type TxOutput,
  resolveScriptWitnesses,
  resolveTransferAction,
  selectProgrammableInputs,
} from "@ada-anvil/programmable-tokens";
import { unwrap } from "trynot";
import { buildTx } from "./build-tx";
import { ctx } from "./setup";

export async function buildBurn(input: {
  minterAddress: string;
  policyId: string;
  assetName: string;
  quantity: bigint;
}): Promise<string> {
  const mintedUnits = new Map([[input.policyId + input.assetName, -input.quantity]]);
  const outputs: TxOutput[] = [];

  const selection = unwrap(
    await selectProgrammableInputs({ owner: input.minterAddress, outputs, mintedUnits }, ctx),
  );
  if (selection.changeOutput) outputs.push(selection.changeOutput);

  const action = unwrap(
    await resolveTransferAction(
      {
        inputs: selection.inputs,
        outputs,
        mintedUnits,
        now: Date.now(),
        registryNodeByPolicyId: selection.registryNodeByPolicyId,
      },
      ctx,
    ),
  );
  const resolvedAction = unwrap(await resolveScriptWitnesses({ action }, ctx));
  return buildTx({ payer: input.minterAddress, action: resolvedAction, mintedUnits });
}
