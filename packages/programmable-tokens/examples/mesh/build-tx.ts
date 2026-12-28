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
