import { type OutputRef, isOutputRef } from "@ada-anvil/utils";
import {
  BigNum,
  ConstrPlutusData,
  BigInt as CslBigInt,
  PlutusData,
  PlutusList,
  type TransactionUnspentOutput,
  hash_plutus_data,
} from "@emurgo/cardano-serialization-lib-nodejs-gc";
import { type ParsedOutputRef, parseOutputRef } from "./parse-output-ref";

export function getOutputId(outputRef: ParsedOutputRef): string;
export function getOutputId(outputRef: OutputRef): string;
export function getOutputId(utxo: TransactionUnspentOutput): string;
export function getOutputId(txHash: string, index: number): string;
export function getOutputId(
  firstParam: ParsedOutputRef | OutputRef | TransactionUnspentOutput | string,
  index?: number,
) {
  let ref: ParsedOutputRef;
  if (typeof firstParam === "object" && "txHash" in firstParam) {
    ref = firstParam;
  } else if (typeof firstParam === "object") {
    ref = {
      txHash: firstParam.input().transaction_id().to_hex(),
      index: firstParam.input().index(),
    };
  } else if (isOutputRef(firstParam)) {
    ref = parseOutputRef(firstParam);
  } else {
    ref = { txHash: firstParam, index: index ?? 0 };
  }
  const plutusList = PlutusList.new();
  plutusList.add(PlutusData.new_bytes(Buffer.from(ref.txHash, "hex")));
  plutusList.add(PlutusData.new_integer(CslBigInt.from_str(String(ref.index))));
  const plutusData = PlutusData.new_constr_plutus_data(
    ConstrPlutusData.new(BigNum.zero(), plutusList),
  );
  return hash_plutus_data(plutusData).to_hex();
}
