import {
  type Network,
  type NetworkId,
  type OutputRef,
  type ParsedScript,
  err,
} from "@ada-anvil/utils";
import {
  type Address,
  DataHash,
  NativeScript,
  PlutusData,
  ScriptRef,
  TransactionHash,
  TransactionInput,
  TransactionOutputBuilder,
  TransactionUnspentOutput,
  type Value,
} from "@emurgo/cardano-serialization-lib-nodejs-gc";
import { type Result, unwrap } from "trynot";
import type { ParsedValue } from "./from-value";
import { getPlutusScript } from "./get-plutus-script";
import { parseBech32Address } from "./parse-bech-32-address";
import { type ParsedOutputRef, parseOutputRef } from "./parse-output-ref";
import { toValue } from "./to-value";

export type SerializeUtxoInput = {
  outputRef: OutputRef | ParsedOutputRef;
  address: string | Address;
  value: ParsedValue | Value;
  inlineDatum?: string;
  dataHash?: string;
  script?: ParsedScript;
};

export type SerializeUtxoOpts = {
  network: Network | NetworkId;
};

export function serializeUtxo(
  utxo: SerializeUtxoInput,
  opts: SerializeUtxoOpts,
): Result<TransactionUnspentOutput> {
  try {
    const outputRef = parseOutputRef(utxo.outputRef);

    const input = TransactionInput.new(
      TransactionHash.from_bytes(Buffer.from(outputRef.txHash, "hex")),
      outputRef.index,
    );

    const address =
      typeof utxo.address === "string"
        ? unwrap(parseBech32Address(utxo.address, opts)).address
        : utxo.address;

    let outputBuilder = TransactionOutputBuilder.new().with_address(address);
    if (utxo.dataHash) {
      outputBuilder = outputBuilder.with_data_hash(DataHash.from_hex(utxo.dataHash));
    }
    if (utxo.inlineDatum) {
      outputBuilder = outputBuilder.with_plutus_data(PlutusData.from_hex(utxo.inlineDatum));
    }
    if (utxo.script?.type === "simple") {
      outputBuilder = outputBuilder.with_script_ref(
        ScriptRef.new_native_script(NativeScript.from_hex(utxo.script.cbor)),
      );
    }
    if (utxo.script?.type === "plutus") {
      outputBuilder = outputBuilder.with_script_ref(
        ScriptRef.new_plutus_script(
          getPlutusScript(
            Buffer.from(utxo.script.cbor, "hex"),
            utxo.script.version,
            utxo.script.hash,
          ),
        ),
      );
    }

    const value = "free" in utxo.value ? utxo.value : unwrap(toValue(utxo.value));
    const output = outputBuilder.next().with_value(value).build();

    return TransactionUnspentOutput.new(input, output);
  } catch (error) {
    return err(error, "Failed to serialize utxo");
  }
}
