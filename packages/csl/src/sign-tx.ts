import { err } from "@ada-anvil/utils";
import { FixedTransaction, type PrivateKey } from "@emurgo/cardano-serialization-lib-nodejs-gc";
import type { Result } from "trynot";

export function signTx(txHex: string, privateKey: PrivateKey): Result<FixedTransaction> {
  try {
    const tx = FixedTransaction.from_bytes(Buffer.from(txHex, "hex"));
    tx.sign_and_add_vkey_signature(privateKey);
    return tx;
  } catch (error) {
    return err(error, "Failed to sign tx");
  }
}
