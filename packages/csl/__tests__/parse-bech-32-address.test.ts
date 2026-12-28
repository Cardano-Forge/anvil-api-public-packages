import { isOk } from "trynot";
import { assert, describe, expect, it } from "vitest";
import { parseBech32Address } from "../src/parse-bech-32-address";

describe("parse Bech32 Address", () => {
  it("from Testnet address", () => {
    const value = parseBech32Address(
      "addr_test1qz9ftj8dtzpsd65gsc94f6cvvhnhm74en9ufe30xegqg0xdcj5svm9t00v9dhwskmuxjd0gptfp8j40rh7864crfzxxs9kr5hu",
      { network: "mainnet" },
    );
    assert(isOk(value));

    expect(value.isScript).toStrictEqual(false);
    expect(value.primaryKeyHash).toStrictEqual(
      "8a95c8ed588306ea88860b54eb0c65e77dfab999789cc5e6ca008799",
    );
    expect(value.stakeAddress?.to_hex()).toStrictEqual(
      "e1b89520cd956f7b0adbba16df0d26bd015a427955e3bf8faae069118d",
    );
    expect(value.address.to_bech32()).toStrictEqual(
      "addr_test1qz9ftj8dtzpsd65gsc94f6cvvhnhm74en9ufe30xegqg0xdcj5svm9t00v9dhwskmuxjd0gptfp8j40rh7864crfzxxs9kr5hu",
    );
    expect(value.stakeKeyHash).toStrictEqual(
      "b89520cd956f7b0adbba16df0d26bd015a427955e3bf8faae069118d",
    );
  });

  it("from Mainnet address", () => {
    const value = parseBech32Address(
      "addr1qx9ftj8dtzpsd65gsc94f6cvvhnhm74en9ufe30xegqg0xdcj5svm9t00v9dhwskmuxjd0gptfp8j40rh7864crfzxxsxq75mr",
      { network: "mainnet" },
    );
    assert(isOk(value));

    expect(value.isScript).toStrictEqual(false);
    expect(value.primaryKeyHash).toStrictEqual(
      "8a95c8ed588306ea88860b54eb0c65e77dfab999789cc5e6ca008799",
    );
    expect(value.stakeAddress?.to_hex()).toStrictEqual(
      "e1b89520cd956f7b0adbba16df0d26bd015a427955e3bf8faae069118d",
    );
    expect(value.address.to_bech32()).toStrictEqual(
      "addr1qx9ftj8dtzpsd65gsc94f6cvvhnhm74en9ufe30xegqg0xdcj5svm9t00v9dhwskmuxjd0gptfp8j40rh7864crfzxxsxq75mr",
    );
    expect(value.stakeKeyHash).toStrictEqual(
      "b89520cd956f7b0adbba16df0d26bd015a427955e3bf8faae069118d",
    );
  });

  it("Testnet Enterpise Address", () => {
    const value = parseBech32Address(
      "addr_test1vqqgk3uyfkfgzt7rp50s4jdkl0ecw7xvh2wmsvf2myreq7gkz22us",
      { network: "mainnet" },
    );
    assert(isOk(value));

    expect(value.isScript).toStrictEqual(false);
    expect(value.primaryKeyHash).toStrictEqual(
      "008b47844d92812fc30d1f0ac9b6fbf38778ccba9db8312ad9079079",
    );
    expect(value.stakeAddress?.to_hex()).toStrictEqual(undefined);
    expect(value.address?.to_bech32()).toStrictEqual(
      "addr_test1vqqgk3uyfkfgzt7rp50s4jdkl0ecw7xvh2wmsvf2myreq7gkz22us",
    );
    expect(value.stakeKeyHash).toStrictEqual(undefined);
  });

  it("Mainnet Enterpise Address", () => {
    const value = parseBech32Address("addr1vyqgk3uyfkfgzt7rp50s4jdkl0ecw7xvh2wmsvf2myreq7gd27kn4", {
      network: "mainnet",
    });
    assert(isOk(value));

    expect(value.isScript).toStrictEqual(false);
    expect(value.primaryKeyHash).toStrictEqual(
      "008b47844d92812fc30d1f0ac9b6fbf38778ccba9db8312ad9079079",
    );
    expect(value.stakeAddress?.to_hex()).toStrictEqual(undefined);
    expect(value.address?.to_bech32()).toStrictEqual(
      "addr1vyqgk3uyfkfgzt7rp50s4jdkl0ecw7xvh2wmsvf2myreq7gd27kn4",
    );
    expect(value.stakeKeyHash).toStrictEqual(undefined);
  });

  it("Plutus Address", () => {
    const value = parseBech32Address(
      "addr_test1wz9jrppy446d7fwntsh23cy55nzutt4jew6yysvnx9tfxyc9fg8fp",
      { network: "mainnet" },
    );
    assert(isOk(value));

    expect(value.isScript).toStrictEqual(true);
    expect(value.primaryKeyHash).toStrictEqual(
      "8b218424ad74df25d35c2ea8e094a4c5c5aeb2cbb442419331569313",
    );
    expect(value.stakeAddress?.to_hex()).toStrictEqual(undefined);
    expect(value.address?.to_bech32()).toStrictEqual(
      "addr_test1wz9jrppy446d7fwntsh23cy55nzutt4jew6yysvnx9tfxyc9fg8fp",
    );
    expect(value.stakeKeyHash).toStrictEqual(undefined);
  });

  it("Invalid Address", () => {
    const value = parseBech32Address("EPA", { network: "mainnet" });
    expect(value).toBeInstanceOf(Error);
  });

  it("Undefined Address", () => {
    const value = parseBech32Address(undefined, { network: "mainnet" });
    expect(value).toBeInstanceOf(Error);
  });
});
