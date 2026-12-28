import {
  FixedTransaction,
  TransactionWitnessSet,
} from "@emurgo/cardano-serialization-lib-nodejs-gc";

export function addSignaturesToTx(txCbor: string, signatures: string[]): FixedTransaction {
  const tx = FixedTransaction.from_bytes(Buffer.from(txCbor, "hex"));
  for (const signature of signatures) {
    const vkeys = TransactionWitnessSet.from_hex(signature).vkeys();
    if (!vkeys) {
      continue;
    }
    for (let i = 0; i < vkeys.len(); i++) {
      tx.add_vkey_witness(vkeys.get(i));
    }
  }
  return tx;
}
