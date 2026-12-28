import { Address } from "@emurgo/cardano-serialization-lib-nodejs-gc";
import { describe, expect, it } from "vitest";
import { isScriptAddress } from "../src/is-script-address";

describe("Is Script Address", () => {
  it("from Testnet address", () => {
    const value = isScriptAddress(
      Address.from_bech32(
        "addr_test1qz9ftj8dtzpsd65gsc94f6cvvhnhm74en9ufe30xegqg0xdcj5svm9t00v9dhwskmuxjd0gptfp8j40rh7864crfzxxs9kr5hu",
      ),
    );
    expect(value).toStrictEqual(false);
  });

  it("from Mainnet address", () => {
    const value = isScriptAddress(
      Address.from_bech32(
        "addr1qx9ftj8dtzpsd65gsc94f6cvvhnhm74en9ufe30xegqg0xdcj5svm9t00v9dhwskmuxjd0gptfp8j40rh7864crfzxxsxq75mr",
      ),
    );
    expect(value).toStrictEqual(false);
  });

  it("from Enterprise Testnet address", () => {
    const value = isScriptAddress(
      Address.from_bech32("addr_test1vqqgk3uyfkfgzt7rp50s4jdkl0ecw7xvh2wmsvf2myreq7gkz22us"),
    );
    expect(value).toStrictEqual(false);
  });

  it("from Enterprise Mainnet address", () => {
    const value = isScriptAddress(
      Address.from_bech32("addr1vyqgk3uyfkfgzt7rp50s4jdkl0ecw7xvh2wmsvf2myreq7gd27kn4"),
    );
    expect(value).toStrictEqual(false);
  });

  it("from Plutus script", () => {
    const value = isScriptAddress(
      Address.from_bech32("addr_test1wz9jrppy446d7fwntsh23cy55nzutt4jew6yysvnx9tfxyc9fg8fp"),
    );
    expect(value).toStrictEqual(true);
  });
});
