import {
  BigNum,
  Credential,
  Ed25519KeyHash,
  ExUnits,
  PlutusData,
  Redeemer,
  RedeemerTag,
  Redeemers,
  RewardAddress,
  ScriptHash,
  Transaction,
  TransactionBody,
  TransactionHash,
  TransactionInput,
  TransactionInputs,
  TransactionOutputs,
  TransactionWitnessSet,
  Withdrawals,
  createIndexGetterFromTxIndexes,
  getTxIndexes,
} from "@ada-anvil/csl";
import {
  type IndexPlaceholder,
  type OutputRef,
  type ParsedCredential,
  parseOutputRef,
} from "@ada-anvil/utils";
import { assert, isErr, unwrap } from "trynot";
import { describe, expect, it } from "vitest";
import { createIndexGetter } from "../src/index-getter";

const referenceInputs: OutputRef[] = [`${"b".repeat(64)}#0`, `${"a".repeat(64)}#3`];
// Out of ledger order: keys and scripts mixed, hashes unsorted
const withdrawals: ParsedCredential[] = [
  { type: "key", hash: "0".repeat(56) },
  { type: "script", hash: "f".repeat(56) },
  { type: "key", hash: "9".repeat(56) },
  { type: "script", hash: "1".repeat(56) },
];

function buildTx(): Transaction {
  const inputs = TransactionInputs.new();
  inputs.add(TransactionInput.new(TransactionHash.from_hex("c".repeat(64)), 0));
  const body = TransactionBody.new_tx_body(inputs, TransactionOutputs.new(), BigNum.zero());

  const cslReferenceInputs = TransactionInputs.new();
  for (const referenceInput of referenceInputs) {
    const outputRef = parseOutputRef(referenceInput);
    cslReferenceInputs.add(
      TransactionInput.new(TransactionHash.from_hex(outputRef.txHash), outputRef.index),
    );
  }
  body.set_reference_inputs(cslReferenceInputs);

  const cslWithdrawals = Withdrawals.new();
  for (const withdrawal of withdrawals) {
    let credential = Credential.from_keyhash(Ed25519KeyHash.from_hex(withdrawal.hash));
    if (withdrawal.type === "script") {
      credential = Credential.from_scripthash(ScriptHash.from_hex(withdrawal.hash));
    }
    cslWithdrawals.insert(RewardAddress.new(0, credential), BigNum.zero());
  }
  body.set_withdrawals(cslWithdrawals);

  const redeemers = Redeemers.new();
  // One spend and one mint come before the reward redeemers of the two script withdrawals
  for (const [tag, index] of [
    [RedeemerTag.new_reward(), 1],
    [RedeemerTag.new_spend(), 0],
    [RedeemerTag.new_reward(), 0],
    [RedeemerTag.new_mint(), 0],
  ] as const) {
    redeemers.add(
      Redeemer.new(
        tag,
        BigNum.from_str(index.toString()),
        PlutusData.from_hex("00"),
        ExUnits.new(BigNum.zero(), BigNum.zero()),
      ),
    );
  }
  const witnessSet = TransactionWitnessSet.new();
  witnessSet.set_redeemers(redeemers);

  return Transaction.from_hex(Transaction.new(body, witnessSet).to_hex());
}

const placeholders: IndexPlaceholder[] = [
  ...referenceInputs.map((referenceInput) => ({
    $index: { referenceInput: parseOutputRef(referenceInput) },
  })),
  ...withdrawals.map((withdrawal) => ({ $index: { withdrawal: withdrawal.hash } })),
  ...withdrawals
    .filter((withdrawal) => withdrawal.type === "script")
    .map((withdrawal) => ({ $index: { redeemer: { withdrawal: withdrawal.hash } } })),
];

describe("createIndexGetter", () => {
  it("should give the same indexes as getTxIndexes of the built transaction", () => {
    const getIndex = createIndexGetter({
      referenceInputs,
      withdrawals,
      redeemerCounts: { spend: 1, mint: 1, cert: 0 },
    });
    const getTxIndex = createIndexGetterFromTxIndexes(getTxIndexes(buildTx()));
    for (const placeholder of placeholders) {
      expect(unwrap(getIndex({ placeholder, path: "" }))).toBe(
        unwrap(getTxIndex({ placeholder, path: "" })),
      );
    }
  });

  it("should sort withdrawals with script credentials first, then by hash", () => {
    const getIndex = createIndexGetter({
      referenceInputs: [],
      withdrawals,
      redeemerCounts: { spend: 0, mint: 0, cert: 0 },
    });
    const indexes = withdrawals.map((withdrawal) =>
      unwrap(getIndex({ placeholder: { $index: { withdrawal: withdrawal.hash } }, path: "" })),
    );
    expect(indexes).toStrictEqual([2, 1, 3, 0]);
  });

  it("should not count a redeemer for a native script withdrawal", () => {
    const getIndex = createIndexGetter({
      referenceInputs: [],
      withdrawals: [
        { type: "script", hash: "1".repeat(56), hasRedeemer: false },
        { type: "script", hash: "f".repeat(56) },
      ],
      redeemerCounts: { spend: 1, mint: 0, cert: 0 },
    });
    const withdrawal = "f".repeat(56);
    expect(getIndex({ placeholder: { $index: { withdrawal } }, path: "" })).toBe(1);
    expect(getIndex({ placeholder: { $index: { redeemer: { withdrawal } } }, path: "" })).toBe(1);
  });

  it("should fail on inputs, mints and missing targets", () => {
    const getIndex = createIndexGetter({
      referenceInputs,
      withdrawals,
      redeemerCounts: { spend: 0, mint: 0, cert: 0 },
    });
    const input = getIndex({
      placeholder: { $index: { input: { txHash: "c".repeat(64), index: 0 } } },
      path: "/idx",
    });
    assert(isErr(input));
    expect(input.message).toBe(
      "Could not resolve $index placeholder at /idx: the positions of inputs and mints are not supported",
    );
    const missing = getIndex({ placeholder: { $index: { withdrawal: "e".repeat(56) } }, path: "" });
    assert(isErr(missing));
    expect(missing.message).toBe(
      `Could not resolve $index placeholder at /: withdrawal ${"e".repeat(56)} is not in the transaction`,
    );
  });
});
