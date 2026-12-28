import { Address } from "@emurgo/cardano-serialization-lib-nodejs-gc";
import { isOk } from "trynot";
import { assert, describe, expect, it } from "vitest";
import { extractStakeAddress } from "../src/extract-stake-address";

describe("Extract Stake Address", () => {
  it("from Testnet address", () => {
    const value = extractStakeAddress(
      Address.from_bech32(
        "addr_test1qz9ftj8dtzpsd65gsc94f6cvvhnhm74en9ufe30xegqg0xdcj5svm9t00v9dhwskmuxjd0gptfp8j40rh7864crfzxxs9kr5hu",
      ),
      { network: "preprod" },
    );
    assert(isOk(value));
    expect(value.to_bech32()).toStrictEqual(
      "stake_test1uzuf2gxdj4hhkzkmhgtd7rfxh5q45sne2h3mlra2up53rrgx6yp4m",
    );
  });

  it("from Mainnet address", () => {
    const value = extractStakeAddress(
      Address.from_bech32(
        "addr1qx9ftj8dtzpsd65gsc94f6cvvhnhm74en9ufe30xegqg0xdcj5svm9t00v9dhwskmuxjd0gptfp8j40rh7864crfzxxsxq75mr",
      ),
      { network: "mainnet" },
    );
    assert(isOk(value));
    expect(value.to_bech32()).toStrictEqual(
      "stake1uxuf2gxdj4hhkzkmhgtd7rfxh5q45sne2h3mlra2up53rrgpswr3x",
    );
  });
});
