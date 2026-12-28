import { type IndexGetter, sortOutputRefs } from "@ada-anvil/csl";
import {
  type OutputRef,
  type ParsedCredential,
  compareCredentials,
  getOutputRef,
} from "@ada-anvil/utils";

export type RedeemerCounts = {
  spend: number;
  mint: number;
  cert: number;
};

export type TxWithdrawal = ParsedCredential & {
  /** Whether a script withdrawal has a redeemer, true by default. Set false for a native script */
  hasRedeemer?: boolean;
};

export type CreateIndexGetterInput = {
  referenceInputs: OutputRef[];
  /** Every withdrawal of the transaction, the caller's own included */
  withdrawals: TxWithdrawal[];
  /** The redeemers that come before the reward redeemers */
  redeemerCounts: RedeemerCounts;
};

/**
 * Resolves `referenceInput`, `withdrawal` and `redeemer.withdrawal` placeholders without a built
 * transaction. Withdrawals are sorted in ledger order: script credentials first, then by hash.
 */
export function createIndexGetter(input: CreateIndexGetterInput): IndexGetter {
  const referenceInputs = sortOutputRefs(input.referenceInputs);
  const withdrawals: string[] = [];
  const redeemerWithdrawals: string[] = [];
  for (const withdrawal of input.withdrawals.toSorted(compareCredentials)) {
    withdrawals.push(withdrawal.hash);
    if (withdrawal.type === "script" && withdrawal.hasRedeemer !== false) {
      redeemerWithdrawals.push(withdrawal.hash);
    }
  }
  const rewardRedeemersStart =
    input.redeemerCounts.spend + input.redeemerCounts.mint + input.redeemerCounts.cert;

  return (getterInput) => {
    let index: number;
    let description: string;
    if ("referenceInput" in getterInput.placeholder.$index) {
      const outputRef = getOutputRef(getterInput.placeholder.$index.referenceInput);
      description = `reference input ${outputRef}`;
      index = referenceInputs.indexOf(outputRef);
    } else if ("withdrawal" in getterInput.placeholder.$index) {
      description = `withdrawal ${getterInput.placeholder.$index.withdrawal}`;
      index = withdrawals.indexOf(getterInput.placeholder.$index.withdrawal);
    } else if ("redeemer" in getterInput.placeholder.$index) {
      description = `redeemer of withdrawal ${getterInput.placeholder.$index.redeemer.withdrawal}`;
      index = redeemerWithdrawals.indexOf(getterInput.placeholder.$index.redeemer.withdrawal);
      if (index >= 0) index += rewardRedeemersStart;
    } else {
      return new Error(
        `Could not resolve $index placeholder at ${getterInput.path || "/"}: the positions of inputs and mints are not supported`,
      );
    }
    if (index < 0) {
      return new Error(
        `Could not resolve $index placeholder at ${getterInput.path || "/"}: ${description} is not in the transaction`,
      );
    }
    return index;
  };
}
