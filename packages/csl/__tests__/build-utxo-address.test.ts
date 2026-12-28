import { Credential, ScriptHash } from "@emurgo/cardano-serialization-lib-nodejs-gc";
import { isErr, unwrap } from "trynot";
import { describe, expect, it } from "vitest";
import { buildUtxoAddress } from "../src/build-utxo-address";

const paymentCredential = Credential.from_scripthash(
  ScriptHash.from_hex("fd5939fb5601e5b41eee666dba14c0a7d151d4cd9b0e16691ce3a9a4"),
).to_hex();
const stakeCredential = Credential.from_scripthash(
  ScriptHash.from_hex("541c28613c1c9a51981236edca8fecdee61e7e48a2b79957009e8409"),
).to_hex();

describe("buildUtxoAddress", () => {
  it("should build an enterprise address without a stake credential", () => {
    expect(
      unwrap(buildUtxoAddress({ paymentCredential }, { network: "preprod" })).to_bech32(),
    ).toBe("addr_test1wr74jw0m2cq7tdq7aenxmws5cznaz5w5ekdsu9nfrn36nfqk5guhm");
  });

  it("should build a base address with a stake credential", () => {
    expect(
      unwrap(
        buildUtxoAddress({ paymentCredential, stakeCredential }, { network: "mainnet" }),
      ).to_bech32(),
    ).toBe(
      "addr1x874jw0m2cq7tdq7aenxmws5cznaz5w5ekdsu9nfrn36nfz5rs5xz0qunfgesy3kah9glmx7uc08uj9zk7v4wqy7ssysld7l5a",
    );
  });

  it("should return an error for an invalid credential", () => {
    expect(isErr(buildUtxoAddress({ paymentCredential: "zz" }, { network: "preprod" }))).toBe(true);
  });
});
