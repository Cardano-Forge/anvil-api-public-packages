import {
  type TxOutput,
  buildProgrammableAddress,
  resolveScriptWitnesses,
  resolveTransferAction,
} from "@ada-anvil/programmable-tokens";
import { unwrap } from "trynot";
import { buildTx } from "./build-tx";
import { ctx } from "./setup";

export async function buildMint(input: {
  minterAddress: string;
  receiverAddress: string;
  policyId: string;
  assetName: string;
  quantity: bigint;
}): Promise<string> {
  const mintedUnits = new Map([[input.policyId + input.assetName, input.quantity]]);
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

  const action = unwrap(
    await resolveTransferAction({ inputs: [], outputs, mintedUnits, now: Date.now() }, ctx),
  );
  const resolvedAction = unwrap(await resolveScriptWitnesses({ action }, ctx));
  return buildTx({ payer: input.minterAddress, action: resolvedAction, mintedUnits });
}
