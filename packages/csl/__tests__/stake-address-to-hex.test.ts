import { Address } from "@emurgo/cardano-serialization-lib-nodejs-gc";
import { describe, expect, it } from "vitest";
import { stakeAddressToHex } from "../src/stake-address-to-hex";

describe("Stake Address to hex", () => {
  it("from Testnet address", () => {
    const value = stakeAddressToHex(
      Address.from_bech32(
        "addr_test1qz9ftj8dtzpsd65gsc94f6cvvhnhm74en9ufe30xegqg0xdcj5svm9t00v9dhwskmuxjd0gptfp8j40rh7864crfzxxs9kr5hu",
      ),
    );
    expect(value).toBeInstanceOf(Error);
  });

  it("from Mainnet address", () => {
    const value = stakeAddressToHex(
      Address.from_bech32(
        "addr1qx9ftj8dtzpsd65gsc94f6cvvhnhm74en9ufe30xegqg0xdcj5svm9t00v9dhwskmuxjd0gptfp8j40rh7864crfzxxsxq75mr",
      ),
    );
    expect(value).toBeInstanceOf(Error);
  });

  it("from Enterprise Testnet address", () => {
    const value = stakeAddressToHex(
      Address.from_bech32("addr_test1vqqgk3uyfkfgzt7rp50s4jdkl0ecw7xvh2wmsvf2myreq7gkz22us"),
    );
    expect(value).toBeInstanceOf(Error);
  });

  it("from Enterprise Mainnet address", () => {
    const value = stakeAddressToHex(
      Address.from_bech32("addr1vyqgk3uyfkfgzt7rp50s4jdkl0ecw7xvh2wmsvf2myreq7gd27kn4"),
    );
    expect(value).toBeInstanceOf(Error);
  });

  it("from Plutus script", () => {
    const value = stakeAddressToHex(
      Address.from_bech32("addr_test1wz9jrppy446d7fwntsh23cy55nzutt4jew6yysvnx9tfxyc9fg8fp"),
    );
    expect(value).toBeInstanceOf(Error);
  });

  it("from testnet stake", () => {
    const value = stakeAddressToHex(
      Address.from_bech32("stake_test1uzuf2gxdj4hhkzkmhgtd7rfxh5q45sne2h3mlra2up53rrgx6yp4m"),
    );
    expect(value).toStrictEqual("b89520cd956f7b0adbba16df0d26bd015a427955e3bf8faae069118d");
  });

  it("from mainnet stake", () => {
    const value = stakeAddressToHex(
      Address.from_bech32("stake1uxuf2gxdj4hhkzkmhgtd7rfxh5q45sne2h3mlra2up53rrgpswr3x"),
    );
    expect(value).toStrictEqual("b89520cd956f7b0adbba16df0d26bd015a427955e3bf8faae069118d");
  });
});
