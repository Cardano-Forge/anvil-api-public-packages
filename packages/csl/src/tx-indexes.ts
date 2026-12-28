import {
  type IndexPlaceholder,
  type OutputRef,
  type WithoutIndexPlaceholders,
  compareCredentials,
  err,
  indexPlaceholderSchema,
} from "@ada-anvil/utils";
import { RedeemerTagKind, Transaction } from "@emurgo/cardano-serialization-lib-nodejs-gc";
import { type Result, unwrap } from "trynot";
import { getCredentialFromCsl } from "./build-address";
import { cslListToArr } from "./csl-list";
import { getOutputRef } from "./parse-output-ref";
import { sortOutputRefs } from "./sort-output-refs";

export type TxIndexes = {
  inputOutputRefs: OutputRef[];
  referenceInputOutputRefs: OutputRef[];
  /** Credential hashes in ledger order, whatever the CBOR order */
  withdrawals: string[];
  mintedPolicies: string[];
  /**
   * In the order scripts see `tx.redeemers`
   * @see https://github.com/aiken-lang/stdlib/blob/main/lib/cardano/transaction.ak#L67
   */
  redeemerPointers: RedeemerPointer[];
};

type RedeemerPointer = {
  tag: number;
  index: number;
};

export type FoundIndexPlaceholder = {
  path: string;
  placeholder: IndexPlaceholder;
};

export function getTxIndexes(tx: Transaction): TxIndexes;
export function getTxIndexes(tx: string): Result<TxIndexes>;
export function getTxIndexes(tx: string | Transaction): Result<TxIndexes> {
  if (typeof tx === "string") {
    try {
      return getTxIndexes(Transaction.from_hex(tx));
    } catch (error) {
      return err(error, "Failed to get tx indexes");
    }
  }

  const body = tx.body();

  const redeemerPointers =
    cslListToArr(tx.witness_set().redeemers(), (redeemer) => ({
      tag: redeemer.tag().kind(),
      index: Number(redeemer.index().to_str()),
    })) ?? [];

  // The ledger orders redeemers by tag (spend, mint, cert, reward, vote, propose), then by index
  redeemerPointers.sort((first, second) => first.tag - second.tag || first.index - second.index);

  const withdrawalCredentials =
    cslListToArr(body.withdrawals()?.keys(), (rewardAddress) =>
      getCredentialFromCsl(rewardAddress.payment_cred()),
    ) ?? [];
  withdrawalCredentials.sort(compareCredentials);

  return {
    inputOutputRefs: cslListToArr(body.inputs(), (input) => getOutputRef(input)),
    // The ledger sorts reference inputs before passing them to scripts
    referenceInputOutputRefs: sortOutputRefs(cslListToArr(body.reference_inputs()) ?? []),
    withdrawals: withdrawalCredentials.map((credential) => credential.hash),
    mintedPolicies:
      body
        .mint()
        ?.to_js_value()
        .map(([policyId]) => policyId) ?? [],
    redeemerPointers,
  };
}

export type GetPlaceholderIndexInput = {
  placeholder: IndexPlaceholder;
  txIndexes: TxIndexes;
  path: string;
};

export function getPlaceholderIndex(input: GetPlaceholderIndexInput): Result<number> {
  const target = input.placeholder.$index;
  let index: number;
  let description: string;
  if ("input" in target) {
    description = `input ${getOutputRef(target.input)}`;
    index = input.txIndexes.inputOutputRefs.indexOf(getOutputRef(target.input));
  } else if ("referenceInput" in target) {
    description = `reference input ${getOutputRef(target.referenceInput)}`;
    index = input.txIndexes.referenceInputOutputRefs.indexOf(getOutputRef(target.referenceInput));
  } else if ("withdrawal" in target) {
    description = `withdrawal ${target.withdrawal}`;
    index = input.txIndexes.withdrawals.indexOf(target.withdrawal);
  } else if ("mint" in target) {
    description = `minted policy ${target.mint}`;
    index = input.txIndexes.mintedPolicies.indexOf(target.mint);
  } else {
    description = `redeemer of withdrawal ${target.redeemer.withdrawal}`;
    const withdrawalIndex = input.txIndexes.withdrawals.indexOf(target.redeemer.withdrawal);
    index = input.txIndexes.redeemerPointers.findIndex(
      (redeemerPointer) =>
        redeemerPointer.tag === RedeemerTagKind.Reward && redeemerPointer.index === withdrawalIndex,
    );
  }
  if (index < 0) {
    return new Error(
      `Could not resolve $index placeholder at ${input.path || "/"}: ${description} is not in the transaction`,
    );
  }
  return index;
}

export type IndexGetterInput = {
  placeholder: IndexPlaceholder;
  path: string;
};

export type IndexGetter = (input: IndexGetterInput) => Result<number>;

export function createIndexGetterFromTxIndexes(txIndexes: TxIndexes): IndexGetter {
  return (input) => getPlaceholderIndex({ ...input, txIndexes });
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== "object" || value === null) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function parsePlaceholder(input: {
  value: Record<string, unknown>;
  path: string;
}): Result<IndexPlaceholder> {
  const parsed = indexPlaceholderSchema.safeParse(input.value);
  if (!parsed.success) {
    return new Error(`Invalid $index placeholder at ${input.path || "/"}: ${parsed.error.message}`);
  }
  return parsed.data;
}

export type FindIndexPlaceholdersInput = {
  value: unknown;
  path?: string;
};

export function findIndexPlaceholders(
  input: FindIndexPlaceholdersInput,
): Result<FoundIndexPlaceholder[]> {
  try {
    const path = input.path ?? "";
    if (Array.isArray(input.value)) {
      return input.value.flatMap((item, itemIndex) =>
        unwrap(findIndexPlaceholders({ value: item, path: `${path}/${itemIndex}` })),
      );
    }
    if (!isPlainObject(input.value)) {
      return [];
    }
    if ("$index" in input.value) {
      return [{ path, placeholder: unwrap(parsePlaceholder({ value: input.value, path })) }];
    }
    return Object.entries(input.value).flatMap(([key, item]) =>
      unwrap(findIndexPlaceholders({ value: item, path: `${path}/${key}` })),
    );
  } catch (error) {
    return err(error);
  }
}

export type ResolveIndexPlaceholdersInput<T> = {
  value: T;
  getIndex?: IndexGetter;
  path?: string;
};

/** Placeholders resolve to 0 when `getIndex` is not given */
export function resolveIndexPlaceholders<T>(
  input: ResolveIndexPlaceholdersInput<T>,
): Result<WithoutIndexPlaceholders<T>>;
export function resolveIndexPlaceholders(
  input: ResolveIndexPlaceholdersInput<unknown>,
): Result<unknown> {
  try {
    const path = input.path ?? "";
    if (Array.isArray(input.value)) {
      return input.value.map((item, itemIndex) =>
        unwrap(
          resolveIndexPlaceholders({
            value: item,
            getIndex: input.getIndex,
            path: `${path}/${itemIndex}`,
          }),
        ),
      );
    }
    if (!isPlainObject(input.value)) {
      return input.value;
    }
    if ("$index" in input.value) {
      const placeholder = unwrap(parsePlaceholder({ value: input.value, path }));
      if (!input.getIndex) return 0;
      return unwrap(input.getIndex({ placeholder, path }));
    }
    const resolved: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(input.value)) {
      resolved[key] = unwrap(
        resolveIndexPlaceholders({
          value: item,
          getIndex: input.getIndex,
          path: `${path}/${key}`,
        }),
      );
    }
    return resolved;
  } catch (error) {
    return err(error);
  }
}
