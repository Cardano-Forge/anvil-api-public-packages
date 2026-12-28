import {
  BigNum,
  Credential,
  Ed25519KeyHash,
  ExUnits,
  Language,
  PlutusData,
  PlutusScriptSource,
  PlutusWitness,
  Redeemer,
  RedeemerTag,
  RedeemerTagKind,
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
  WithdrawalsBuilder,
} from "@emurgo/cardano-serialization-lib-nodejs-gc";
import { isErr, unwrap } from "trynot";
import { assert, describe, expect, it } from "vitest";
import {
  type TxIndexes,
  createIndexGetterFromTxIndexes,
  findIndexPlaceholders,
  getTxIndexes,
  resolveIndexPlaceholders,
} from "../src/tx-indexes";

const txHashA = "a".repeat(64);
const txHashB = "b".repeat(64);
const scriptHash = "c".repeat(56);

const txIndexes: TxIndexes = {
  inputOutputRefs: [`${txHashA}#0`, `${txHashB}#1`],
  referenceInputOutputRefs: [`${txHashA}#3`, `${txHashB}#0`],
  withdrawals: ["d".repeat(56), scriptHash],
  mintedPolicies: [scriptHash],
  redeemerPointers: [],
};

const redeemerWithPlaceholders = {
  params_idx: { $index: { referenceInput: { txHash: txHashB, index: 0 } } },
  wdrl_idx: { $index: { withdrawal: scriptHash } },
  proofs: [
    {
      __variant: "TokenExists",
      __data: { node_idx: { $index: { input: { txHash: txHashB, index: 1 } } } },
    },
    { __variant: "Other", __data: { node_idx: { $index: { mint: scriptHash } } } },
  ],
  amount: 10n,
  name: "unchanged",
};

describe("resolveIndexPlaceholders", () => {
  it("should resolve nested placeholders from the tx indexes", () => {
    expect(
      unwrap(
        resolveIndexPlaceholders({
          value: redeemerWithPlaceholders,
          getIndex: createIndexGetterFromTxIndexes(txIndexes),
        }),
      ),
    ).toStrictEqual({
      params_idx: 1,
      wdrl_idx: 1,
      proofs: [
        { __variant: "TokenExists", __data: { node_idx: 1 } },
        { __variant: "Other", __data: { node_idx: 0 } },
      ],
      amount: 10n,
      name: "unchanged",
    });
  });

  it("should resolve placeholders to 0 without tx indexes", () => {
    expect(unwrap(resolveIndexPlaceholders({ value: redeemerWithPlaceholders }))).toMatchObject({
      params_idx: 0,
      wdrl_idx: 0,
    });
  });

  it("should not mutate the input value", () => {
    const before = structuredClone(redeemerWithPlaceholders);
    unwrap(
      resolveIndexPlaceholders({
        value: redeemerWithPlaceholders,
        getIndex: createIndexGetterFromTxIndexes(txIndexes),
      }),
    );
    expect(redeemerWithPlaceholders).toStrictEqual(before);
  });

  it("should leave values without placeholders untouched", () => {
    expect(
      unwrap(
        resolveIndexPlaceholders({
          value: "abcd",
          getIndex: createIndexGetterFromTxIndexes(txIndexes),
        }),
      ),
    ).toBe("abcd");
    expect(
      unwrap(
        resolveIndexPlaceholders({
          value: { constructor: 0, fields: [] },
          getIndex: createIndexGetterFromTxIndexes(txIndexes),
        }),
      ),
    ).toStrictEqual({
      constructor: 0,
      fields: [],
    });
  });

  it("should fail with the path when the referenced element is missing", () => {
    const missing = { params_idx: { $index: { referenceInput: { txHash: txHashA, index: 9 } } } };
    const result = resolveIndexPlaceholders({
      value: missing,
      getIndex: createIndexGetterFromTxIndexes(txIndexes),
    });
    assert(isErr(result));
    expect(result.message).toBe(
      `Could not resolve $index placeholder at /params_idx: reference input ${txHashA}#9 is not in the transaction`,
    );
  });

  describe("with a withdrawal redeemer placeholder", () => {
    const keyHash = "d".repeat(56);
    const redeemerTxIndexes: TxIndexes = {
      ...txIndexes,
      withdrawals: [keyHash, scriptHash],
      redeemerPointers: [
        { tag: RedeemerTagKind.Spend, index: 0 },
        { tag: RedeemerTagKind.Mint, index: 0 },
        { tag: RedeemerTagKind.Reward, index: 1 },
      ],
    };

    it("should resolve to the position of the withdrawal redeemer among all the redeemers", () => {
      const value = { idx: { $index: { redeemer: { withdrawal: scriptHash } } } };
      expect(
        unwrap(
          resolveIndexPlaceholders({
            value,
            getIndex: createIndexGetterFromTxIndexes(redeemerTxIndexes),
          }),
        ),
      ).toStrictEqual({ idx: 2 });
    });

    it("should resolve to the redeemer of the withdrawal after the tx builder sorts the withdrawals", () => {
      const withdrawalsBuilder = WithdrawalsBuilder.new();
      // Inserted out of order, the redeemer data marks the withdrawal it belongs to
      const withdrawalHashes = ["f".repeat(56), scriptHash, "a".repeat(56)];
      for (const [withdrawalIndex, withdrawalHash] of withdrawalHashes.entries()) {
        const scriptSource = PlutusScriptSource.new_ref_input(
          ScriptHash.from_hex(withdrawalHash),
          TransactionInput.new(TransactionHash.from_hex(txHashA), withdrawalIndex),
          Language.new_plutus_v3(),
          100,
        );
        withdrawalsBuilder.add_with_plutus_witness(
          RewardAddress.new(0, Credential.from_scripthash(ScriptHash.from_hex(withdrawalHash))),
          BigNum.zero(),
          PlutusWitness.new_with_ref_without_datum(
            scriptSource,
            Redeemer.new(
              RedeemerTag.new_reward(),
              BigNum.zero(),
              PlutusData.from_hex(`0${withdrawalIndex}`),
              ExUnits.new(BigNum.zero(), BigNum.zero()),
            ),
          ),
        );
      }

      const redeemers = Redeemers.new();
      const plutusWitnesses = withdrawalsBuilder.get_plutus_witnesses();
      for (let witnessIndex = 0; witnessIndex < plutusWitnesses.len(); witnessIndex++) {
        const redeemer = plutusWitnesses.get(witnessIndex).redeemer();
        assert(redeemer);
        redeemers.add(redeemer);
      }
      redeemers.add(
        Redeemer.new(
          RedeemerTag.new_spend(),
          BigNum.zero(),
          PlutusData.from_hex("09"),
          ExUnits.new(BigNum.zero(), BigNum.zero()),
        ),
      );
      const witnessSet = TransactionWitnessSet.new();
      witnessSet.set_redeemers(redeemers);
      const body = TransactionBody.new_tx_body(
        TransactionInputs.new(),
        TransactionOutputs.new(),
        BigNum.zero(),
      );
      body.set_withdrawals(withdrawalsBuilder.build());
      const tx = Transaction.new(body, witnessSet);

      const value = { idx: { $index: { redeemer: { withdrawal: scriptHash } } } };
      // The spend redeemer comes first, then the reward redeemers in sorted withdrawal order
      expect(
        unwrap(
          resolveIndexPlaceholders({
            value,
            getIndex: createIndexGetterFromTxIndexes(getTxIndexes(tx)),
          }),
        ),
      ).toStrictEqual({ idx: 2 });

      const redeemerPointer = getTxIndexes(tx).redeemerPointers[2];
      let pointedRedeemerData: string | undefined;
      for (let redeemerIndex = 0; redeemerIndex < redeemers.len(); redeemerIndex++) {
        const redeemer = redeemers.get(redeemerIndex);
        if (
          redeemer.tag().kind() === redeemerPointer?.tag &&
          Number(redeemer.index().to_str()) === redeemerPointer.index
        ) {
          pointedRedeemerData = redeemer.data().to_hex();
        }
      }
      expect(pointedRedeemerData).toBe("01");
    });

    it("should fail when the withdrawal has no redeemer or is not in the transaction", () => {
      for (const withdrawal of [keyHash, "e".repeat(56)]) {
        const value = { idx: { $index: { redeemer: { withdrawal } } } };
        const result = resolveIndexPlaceholders({
          value,
          getIndex: createIndexGetterFromTxIndexes(redeemerTxIndexes),
        });
        assert(isErr(result));
        expect(result.message).toBe(
          `Could not resolve $index placeholder at /idx: redeemer of withdrawal ${withdrawal} is not in the transaction`,
        );
      }
    });
  });
});

describe("findIndexPlaceholders", () => {
  it("should find placeholders with their paths", () => {
    expect(
      unwrap(findIndexPlaceholders({ value: redeemerWithPlaceholders })).map(
        (foundPlaceholder) => foundPlaceholder.path,
      ),
    ).toStrictEqual([
      "/params_idx",
      "/wdrl_idx",
      "/proofs/0/__data/node_idx",
      "/proofs/1/__data/node_idx",
    ]);
  });

  it("should fail on malformed placeholders", () => {
    const unknownTarget = findIndexPlaceholders({ value: { idx: { $index: { output: 0 } } } });
    assert(isErr(unknownTarget));
    expect(unknownTarget.message).toContain("Invalid $index placeholder at /idx");
    const extraKey = findIndexPlaceholders({
      value: { idx: { $index: { withdrawal: scriptHash }, extra: 1 } },
    });
    assert(isErr(extraKey));
    expect(extraKey.message).toContain("Invalid $index placeholder at /idx");
  });
});

describe("getTxIndexes", () => {
  it("should read reference inputs in ledger order", () => {
    const referenceInputs = TransactionInputs.new();
    referenceInputs.add(TransactionInput.new(TransactionHash.from_hex(txHashB), 0));
    referenceInputs.add(TransactionInput.new(TransactionHash.from_hex(txHashA), 3));
    referenceInputs.add(TransactionInput.new(TransactionHash.from_hex(txHashA), 1));
    const body = TransactionBody.new_tx_body(
      TransactionInputs.new(),
      TransactionOutputs.new(),
      BigNum.zero(),
    );
    body.set_reference_inputs(referenceInputs);
    const tx = Transaction.new(body, TransactionWitnessSet.new());
    expect(getTxIndexes(tx).referenceInputOutputRefs).toStrictEqual([
      `${txHashA}#1`,
      `${txHashA}#3`,
      `${txHashB}#0`,
    ]);
  });

  it("should read withdrawals in ledger order, scripts before keys, whatever the CBOR order", () => {
    const withdrawals = Withdrawals.new();
    for (const credential of [
      Credential.from_keyhash(Ed25519KeyHash.from_hex("0".repeat(56))),
      Credential.from_scripthash(ScriptHash.from_hex("f".repeat(56))),
      Credential.from_keyhash(Ed25519KeyHash.from_hex("9".repeat(56))),
      Credential.from_scripthash(ScriptHash.from_hex("1".repeat(56))),
    ]) {
      withdrawals.insert(RewardAddress.new(0, credential), BigNum.zero());
    }
    const body = TransactionBody.new_tx_body(
      TransactionInputs.new(),
      TransactionOutputs.new(),
      BigNum.zero(),
    );
    body.set_withdrawals(withdrawals);
    const tx = Transaction.from_hex(Transaction.new(body, TransactionWitnessSet.new()).to_hex());
    expect(getTxIndexes(tx).withdrawals).toStrictEqual([
      "1".repeat(56),
      "f".repeat(56),
      "0".repeat(56),
      "9".repeat(56),
    ]);
  });

  it("should order the redeemer pointers by tag, then by index", () => {
    const redeemers = Redeemers.new();
    for (const [tag, index] of [
      [RedeemerTag.new_reward(), 1],
      [RedeemerTag.new_spend(), 2],
      [RedeemerTag.new_mint(), 0],
      [RedeemerTag.new_reward(), 0],
      [RedeemerTag.new_spend(), 0],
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
    const body = TransactionBody.new_tx_body(
      TransactionInputs.new(),
      TransactionOutputs.new(),
      BigNum.zero(),
    );
    expect(getTxIndexes(Transaction.new(body, witnessSet)).redeemerPointers).toStrictEqual([
      { tag: RedeemerTagKind.Spend, index: 0 },
      { tag: RedeemerTagKind.Spend, index: 2 },
      { tag: RedeemerTagKind.Mint, index: 0 },
      { tag: RedeemerTagKind.Reward, index: 0 },
      { tag: RedeemerTagKind.Reward, index: 1 },
    ]);
  });
});

describe("getTxIndexes with a CBOR string", () => {
  it("should read the same indexes as the parsed transaction", () => {
    const inputs = TransactionInputs.new();
    inputs.add(TransactionInput.new(TransactionHash.from_hex(txHashB), 1));
    inputs.add(TransactionInput.new(TransactionHash.from_hex(txHashA), 0));
    const body = TransactionBody.new_tx_body(inputs, TransactionOutputs.new(), BigNum.zero());
    const tx = Transaction.new(body, TransactionWitnessSet.new());
    expect(unwrap(getTxIndexes(tx.to_hex()))).toStrictEqual(getTxIndexes(tx));
  });

  it("should fail on invalid CBOR", () => {
    const result = getTxIndexes("not cbor");
    assert(isErr(result));
    expect(result.message).toMatch(/^Failed to get tx indexes/);
  });
});
