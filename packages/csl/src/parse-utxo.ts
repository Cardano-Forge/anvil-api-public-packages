import { type OutputRef, type ParsedScript, err, getOutputRef } from "@ada-anvil/utils";
import { TransactionUnspentOutput } from "@emurgo/cardano-serialization-lib-nodejs-gc";
import { type Result, unwrap } from "trynot";
import { type ParsedValue, fromValue } from "./from-value";
import { parseOutputRef } from "./parse-output-ref";
import { parseScriptRef } from "./parse-script-ref";

export type Utxo = {
  outputRef: OutputRef;
  value: ParsedValue;
  address: string;
  inlineDatum?: string;
  dataHash?: string;
  script?: ParsedScript;
};

export function parseUtxo(input: Utxo | TransactionUnspentOutput | string): Result<Utxo> {
  try {
    if (typeof input === "object" && "outputRef" in input) {
      return input;
    }
    const utxo = typeof input === "string" ? TransactionUnspentOutput.from_hex(input) : input;
    const outputRef = parseOutputRef(utxo);
    const address = utxo.output().address().to_bech32();
    const value = unwrap(fromValue(utxo.output().amount()));
    const inlineDatum = utxo.output().plutus_data()?.to_hex();
    const dataHash = utxo.output().data_hash()?.to_hex();

    return {
      outputRef: getOutputRef(outputRef.txHash, outputRef.index),
      value,
      address,
      inlineDatum,
      dataHash,
      script: unwrap(parseScriptRef(utxo.output().script_ref())),
    };
  } catch (error) {
    return err(error, "Failed to parse utxo");
  }
}
