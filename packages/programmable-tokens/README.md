# @ada-anvil/programmable-tokens

Helpers for CIP-113 programmable token transaction building.

> [!TIP]
> The [Anvil API](https://dev.ada-anvil.io/guides/nft-and-ft/programmable-tokens-cip-113) takes care of everything CIP-113 and substandard related: token creation and config, allow and deny lists, transfers, mints, burns and seizures.
>
> Use this library if you have your own tx builder or indexer.

## Setup

```bash
npm install @ada-anvil/programmable-tokens
```

```ts
// setup.ts
import { createKoiosDataProvider } from "@ada-anvil/programmable-tokens";

export const koiosApiKey = "<your Koios API key>";

export const ctx = {
  network: "preprod" as const,
  dataProvider: createKoiosDataProvider(
    { baseUrl: "https://preprod.koios.rest/api/v1", apiKey: koiosApiKey },
    { network: "preprod" },
  ),
};
```

> [!NOTE]
> To use your own indexer instead of Koios, implement `DataProvider`.

The transfer example also uses `trynot`:

```bash
npm install trynot
```

## Transfer

```ts
// transfer.ts
import {
  type ResolvedAction,
  type TxOutput,
  buildProgrammableAddress,
  resolveScriptWitnesses,
  resolveTransferAction,
  selectProgrammableInputs,
} from "@ada-anvil/programmable-tokens";
import { unwrap } from "trynot"; // throws if the value is an Error
import { ctx } from "./setup";

export async function resolveTransfer(input: {
  senderAddress: string;
  receiverAddress: string;
  policyId: string;
  assetName: string; // hex
  quantity: bigint;
}): Promise<ResolvedAction> {
  const outputs: TxOutput[] = [
    {
      // Programmable tokens can only go to a programmable address
      address: unwrap(buildProgrammableAddress(input.receiverAddress, ctx)),
      value: {
        lovelace: 0n, // replace with the min ADA when you build the tx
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
  // Add everything in the result to your tx
  return unwrap(await resolveScriptWitnesses({ action }, ctx));
}
```

> [!IMPORTANT]
> If you add your own reference inputs, withdrawals or scripts to the transaction, list them in `otherTxParts`. Otherwise the indexes in the redeemers will be wrong.

```ts
await resolveScriptWitnesses(
  {
    action,
    otherTxParts: {
      referenceInputs: ["<tx hash>#0"],
      withdrawals: [
        { type: "script", hash: "<script hash>" },
        { type: "script", hash: "<multisig hash>", hasRedeemer: false }, // native script
      ],
      redeemerCounts: { spend: 1, mint: 0, cert: 0 }, // number of script spends, mints and certs you add
    },
  },
  ctx,
);
```

## More examples

[Transfer, mint, burn and seize with a tx builder](https://github.com/Cardano-Forge/anvil-api-public-packages/tree/main/packages/programmable-tokens/examples/mesh)

## Rejections

Returned when a transfer, mint or seizure is not allowed for the token.

```ts
// rejection.ts
import {
  RejectionError,
  type ResolveTransferActionInput,
  resolveTransferAction,
} from "@ada-anvil/programmable-tokens";
import { ctx } from "./setup";

export async function getRefusal(input: ResolveTransferActionInput): Promise<string | undefined> {
  const action = await resolveTransferAction(input, ctx);
  if (action instanceof RejectionError) return `${action.code} by token ${action.policyId}`;
  if (action instanceof Error) throw action;
}
```

```
paused                       locked
sender_denied                sender_not_allowed                sender_allow_expired
receiver_denied              receiver_not_allowed              receiver_allow_expired
sending_script_denied        sending_script_not_allowed        sending_script_allow_expired
receiving_script_denied      receiving_script_not_allowed      receiving_script_allow_expired
receiving_script_invalid     owner_datum_invalid               third_party_logic_invalid
minter_missing               minter_invalid
enforcer_missing             enforcer_invalid
```

## Before you submit

- With a base address, sign with the stake key too.
- Build again if the token config or lists changed in the meantime.
- Issuers: register the stake credentials of the minting logic and rules scripts.
