import {
  type TxOutput,
  buildProgrammableAddress,
  resolveScriptWitnesses,
  resolveTransferAction,
  selectProgrammableInputs,
} from "@ada-anvil/programmable-tokens";
import { unwrap } from "trynot"; // throws if the value is an Error
import { buildTx } from "./build-tx";
import { ctx } from "./setup";

export async function buildTransfer(input: {
  senderAddress: string;
  receiverAddress: string;
  policyId: string;
  assetName: string; // hex
  quantity: bigint;
}): Promise<string> {
  const outputs: TxOutput[] = [
    {
      // Programmable tokens can only go to a programmable address
      address: unwrap(buildProgrammableAddress(input.receiverAddress, ctx)),
      value: {
        lovelace: 0n, // replaced with the min ADA in buildTx
        assets: [
          { policyId: input.policyId, assetName: input.assetName, quantity: input.quantity },
        ],
      },
    },
  ];

  // 1. Select the sender's UTxOs
  const selection = unwrap(
    await selectProgrammableInputs({ owner: input.senderAddress, outputs }, ctx),
  );
  if (selection.changeOutput) outputs.push(selection.changeOutput);

  // 2. Get the scripts, reference inputs and signers to add to the tx
  const action = unwrap(
    await resolveTransferAction(
      {
        inputs: selection.inputs,
        outputs,
        now: Date.now(),
        registryNodeByPolicyId: selection.registryNodeByPolicyId,
      },
      ctx,
    ),
  );

  // 3. Get the script sources and redeemers
  const resolvedAction = unwrap(await resolveScriptWitnesses({ action }, ctx));

  // 4. Build the unsigned tx (CBOR hex)
  return buildTx({ payer: input.senderAddress, action: resolvedAction });
}
