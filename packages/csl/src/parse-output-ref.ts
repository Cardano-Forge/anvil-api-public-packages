import { type OutputRef, getOutputRef as getOutputRefUtil, isOutputRef } from "@ada-anvil/utils";
import type {
  TransactionInput,
  TransactionUnspentOutput,
} from "@emurgo/cardano-serialization-lib-nodejs-gc";
import type { Result } from "trynot";

export type ParsedOutputRef = {
  txHash: string;
  index: number;
};

export type ParsableOutputRef =
  | TransactionUnspentOutput
  | TransactionInput
  | ParsedOutputRef
  | OutputRef;

export function parseOutputRef(outputRef: ParsableOutputRef): ParsedOutputRef;
export function parseOutputRef(outputRef: string): Result<ParsedOutputRef>;
export function parseOutputRef(
  input: TransactionUnspentOutput | TransactionInput | ParsedOutputRef | string,
): Result<ParsedOutputRef> {
  if (typeof input === "object" && "txHash" in input) {
    return input;
  }
  if (typeof input === "object") {
    const txInput = "input" in input ? input.input() : input;
    return {
      txHash: txInput.transaction_id().to_hex(),
      index: txInput.index(),
    };
  }
  if (!isOutputRef(input)) {
    return new Error(`${input} is not a valid outputRef`);
  }
  const [txHash, outputIdxStr] = input.split("#");
  return {
    txHash,
    index: Number(outputIdxStr),
  };
}

export function getOutputRef(outputRef: ParsableOutputRef): OutputRef {
  return getOutputRefUtil(parseOutputRef(outputRef));
}
