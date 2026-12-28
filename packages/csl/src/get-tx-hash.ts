import {
  FixedTransaction,
  type Transaction,
  type TransactionHash,
} from "@emurgo/cardano-serialization-lib-nodejs-gc";

export function getTxHash(tx: Transaction | FixedTransaction): TransactionHash {
  let fixedTx: FixedTransaction;
  if (tx instanceof FixedTransaction) {
    fixedTx = tx;
  } else {
    fixedTx = FixedTransaction.from_bytes(tx.to_bytes());
  }

  return fixedTx.transaction_hash();
}
