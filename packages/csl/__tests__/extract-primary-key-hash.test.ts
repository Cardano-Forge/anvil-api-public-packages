import { Address } from "@emurgo/cardano-serialization-lib-nodejs-gc";
import { describe, expect, it } from "vitest";
import { extractPrimaryKeyHash } from "../src/extract-primary-key-hash";

const wallet = {
  keyHash: "008b47844d92812fc30d1f0ac9b6fbf38778ccba9db8312ad9079079",
  addrPreprod: "addr_test1vqqgk3uyfkfgzt7rp50s4jdkl0ecw7xvh2wmsvf2myreq7gkz22us",
  addrMainnet: "addr1vyqgk3uyfkfgzt7rp50s4jdkl0ecw7xvh2wmsvf2myreq7gd27kn4",
};

describe("Get Keyhash from Address Instance", () => {
  it("from Mainnet address", () => {
    const value = extractPrimaryKeyHash(Address.from_bech32(wallet.addrMainnet));
    expect(value).toStrictEqual(wallet.keyHash);
  });

  it("from Testnet address", () => {
    const value = extractPrimaryKeyHash(Address.from_bech32(wallet.addrPreprod));
    expect(value).toStrictEqual(wallet.keyHash);
  });
});
