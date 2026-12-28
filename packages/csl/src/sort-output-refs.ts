import type { OutputRef, ParsedOutputRef } from "@ada-anvil/utils";
import { type ParsableOutputRef, getOutputRef, parseOutputRef } from "./parse-output-ref";

export function sortOutputRefs(refs: ParsableOutputRef[]): OutputRef[] {
  return refs
    .map((ref) => parseOutputRef(ref))
    .toSorted(compareOutputRefs)
    .map((ref) => getOutputRef(ref));
}

export function compareOutputRefs(left: ParsedOutputRef, right: ParsedOutputRef): number {
  if (left.txHash < right.txHash) {
    return -1;
  }
  if (left.txHash > right.txHash) {
    return 1;
  }
  return Math.sign(left.index - right.index);
}
