# @ada-anvil/programmable-tokens

Helpers for CIP-113 programmable token transaction building.

## Setup

```bash
npm install @ada-anvil/programmable-tokens trynot @meshsdk/core
```

ESM only, Node.js 20.19 or later. From CommonJS, use `await import("@ada-anvil/programmable-tokens")`.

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

## Transfer

```ts
// transfer.ts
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

## Build with Mesh

> [!NOTE]
> `buildTx` is shared by all the examples. Replace it if you use another tx builder.

```ts
// build-tx.ts
import {
  type ResolvedAction,
  type ScriptSource,
  getQuantityByUnit,
} from "@ada-anvil/programmable-tokens";
import {
  KoiosProvider,
  type OutRef,
  type PlutusScriptInput,
  TxBuilder,
  type TxPart,
  guard,
  mint,
  output,
  referenceInput,
  spend,
  validity,
  withdrawal,
} from "@meshsdk/core";
import { ctx, koiosApiKey } from "./setup";

const TTL_MS = 2 * 60 * 60 * 1000;

export async function buildTx(input: {
  payer: string;
  action: ResolvedAction;
  mintedUnits?: Map<string, bigint>;
}): Promise<string> {
  const parts: TxPart[] = [];

  for (const txOutput of input.action.outputs) {
    const value: Record<string, bigint> = Object.fromEntries(getQuantityByUnit(txOutput.value));
    // Leave lovelace out to get the min ADA
    const lovelace = BigInt(txOutput.value.lovelace);
    if (lovelace > 0n) value.lovelace = lovelace;

    if (txOutput.inlineDatum) {
      const data = { type: "CBOR" as const, content: txOutput.inlineDatum };
      parts.push(output({ address: txOutput.address, value, datum: { type: "inline", data } }));
    } else {
      parts.push(output({ address: txOutput.address, value }));
    }
  }

  for (const scriptSpend of input.action.spends) {
    parts.push(
      spend.plutus({
        utxo: getOutRef(scriptSpend.outputRef),
        script: getScript(scriptSpend.hash, scriptSpend.scriptSource),
        redeemer: { data: { type: "CBOR", content: scriptSpend.redeemerHex } },
      }),
    );
  }
  for (const scriptWithdrawal of input.action.withdrawals) {
    parts.push(
      withdrawal.plutus({
        script: getScript(scriptWithdrawal.hash, scriptWithdrawal.scriptSource),
        redeemer: { data: { type: "CBOR", content: scriptWithdrawal.redeemerHex } },
        amount: "all",
      }),
    );
  }
  for (const scriptMint of input.action.mints) {
    const assets: Record<string, bigint> = {};
    for (const [unit, quantity] of input.mintedUnits ?? []) {
      if (unit.startsWith(scriptMint.policyId)) assets[unit.slice(56)] = quantity;
    }
    parts.push(
      mint.plutus({
        policyId: scriptMint.policyId,
        script: getScript(scriptMint.policyId, scriptMint.scriptSource),
        redeemer: { data: { type: "CBOR", content: scriptMint.redeemerHex } },
        assets,
      }),
    );
  }

  for (const outputRef of input.action.referenceInputs) {
    parts.push(referenceInput({ utxo: getOutRef(outputRef) }));
  }
  for (const authorizer of input.action.authorizers) {
    if (authorizer.type === "key") parts.push(guard.pubKey({ keyHash: authorizer.hash }));
  }

  // maxValidUntil can be months away, too far for a transaction with scripts
  const until = Math.min(
    Date.now() + TTL_MS,
    input.action.maxValidUntil ?? Number.POSITIVE_INFINITY,
  );
  parts.push(validity({ from: input.action.minValidFrom, until }));

  const txBuilder = new TxBuilder({
    network: ctx.network,
    provider: new KoiosProvider(ctx.network, koiosApiKey),
  });
  return (await txBuilder.build(parts, { payer: input.payer })).tx;
}

function getOutRef(outputRef: string): OutRef {
  const [txHash = "", index] = outputRef.split("#");
  return { txHash, outputIndex: Number(index) };
}

function getScript(hash: string, scriptSource: ScriptSource): PlutusScriptInput {
  if ("code" in scriptSource) return { code: scriptSource.code, version: "V3" };
  return { reference: getOutRef(scriptSource.ref), scriptHash: hash, version: "V3" };
}
```

## Mint

```ts
// mint.ts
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
```

## Burn as the minter

> [!NOTE]
> The token owner has to sign too. In this example they are the same wallet.

```ts
// burn.ts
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
```

## Seize

```ts
// seize.ts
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
```

## Burn as the enforcer

```ts
// enforcer-burn.ts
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
```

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
