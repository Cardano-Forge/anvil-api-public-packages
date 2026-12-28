import {
  Address,
  BaseAddress,
  EnterpriseAddress,
  RewardAddress,
} from "@emurgo/cardano-serialization-lib-nodejs-gc";
import { assert, isErr, isOk } from "trynot";
import { describe, expect, it } from "vitest";
import { resolveAddress } from "./resolve-address";

const tests = {
  script: {
    keyHashes: {
      payment: "fd5939fb5601e5b41eee666dba14c0a7d151d4cd9b0e16691ce3a9a4",
      stake: "541c28613c1c9a51981236edca8fecdee61e7e48a2b79957009e8409",
    },
    addresses: {
      mainnet: {
        base: "addr1x874jw0m2cq7tdq7aenxmws5cznaz5w5ekdsu9nfrn36nfz5rs5xz0qunfgesy3kah9glmx7uc08uj9zk7v4wqy7ssysld7l5a",
        enterprise: "addr1w874jw0m2cq7tdq7aenxmws5cznaz5w5ekdsu9nfrn36nfqduuqc7",
        reward: "stake1792pc2rp8swf55vczgmwmj50an0wv8n7fz3t0x2hqz0ggzgha89lh",
      },
      preprod: {
        base: "addr_test1xr74jw0m2cq7tdq7aenxmws5cznaz5w5ekdsu9nfrn36nfz5rs5xz0qunfgesy3kah9glmx7uc08uj9zk7v4wqy7ssysumrlcz",
        enterprise: "addr_test1wr74jw0m2cq7tdq7aenxmws5cznaz5w5ekdsu9nfrn36nfqk5guhm",
        reward: "stake_test17p2pc2rp8swf55vczgmwmj50an0wv8n7fz3t0x2hqz0ggzgshd8m2",
      },
    },
  },
  wallet: {
    keyHashes: {
      payment: "a7c847fe7a4d7cc59897e34146d4204dc72aa7bb3802228324d3b6de",
      stake: "257142d4d679c6c25ac4927eb220a86fa03e0b07c04d4310961ec9ec",
    },
    addresses: {
      mainnet: {
        base: "addr1qxnus3l70fxhe3vcjl35z3k5ypxuw248hvuqyg5rynfmdh39w9pdf4necmp943yj06ezp2r05qlqkp7qf4p3p9s7e8kq66xwmu",
        enterprise: "addr1vxnus3l70fxhe3vcjl35z3k5ypxuw248hvuqyg5rynfmdhsypmm7g",
        reward: "stake1uyjhzsk56euudsj6cjf8av3q4ph6q0stqlqy6scsjc0vnmqs6t58t",
      },
      preprod: {
        base: "addr_test1qznus3l70fxhe3vcjl35z3k5ypxuw248hvuqyg5rynfmdh39w9pdf4necmp943yj06ezp2r05qlqkp7qf4p3p9s7e8kqevmwhr",
        enterprise: "addr_test1vznus3l70fxhe3vcjl35z3k5ypxuw248hvuqyg5rynfmdhslf083d",
        reward: "stake_test1uqjhzsk56euudsj6cjf8av3q4ph6q0stqlqy6scsjc0vnmqhspkrk",
      },
    },
  },
};

for (const [type, testCase] of Object.entries(tests)) {
  describe(`resolveAddress for ${type} addresses`, () => {
    for (const [network, addresses] of Object.entries(testCase.addresses)) {
      it(`should parse ${network} base address and extract correct key hashes`, () => {
        const bech32 = addresses.base;
        const addressObj = Address.from_bech32(bech32);
        const hex = addressObj.to_hex();

        for (const address of [bech32, addressObj, hex]) {
          const result = resolveAddress({ address });
          assert(isOk(result), "Expected resolveAddress to succeed");
          assert(result instanceof BaseAddress, "Expected BaseAddress");

          expect(resolveAddress({ address: result })).toBe(result);

          const paymentHash = result.payment_cred().has_script_hash()
            ? result.payment_cred().to_scripthash()?.to_hex()
            : result.payment_cred().to_keyhash()?.to_hex();
          const stakeHash = result.stake_cred()?.has_script_hash()
            ? result.stake_cred().to_scripthash()?.to_hex()
            : result.stake_cred()?.to_keyhash()?.to_hex();

          expect(paymentHash).toBe(testCase.keyHashes.payment);
          expect(stakeHash).toBe(testCase.keyHashes.stake);
        }
      });

      it(`should parse ${network} enterprise address and extract correct payment key hash`, () => {
        const bech32 = addresses.enterprise;
        const addressObj = Address.from_bech32(bech32);
        const hex = addressObj.to_hex();

        for (const address of [bech32, addressObj, hex]) {
          const result = resolveAddress({ address });
          assert(isOk(result), "Expected resolveAddress to succeed");
          assert(result instanceof EnterpriseAddress, "Expected EnterpriseAddress");

          expect(resolveAddress({ address: result })).toBe(result);

          const paymentHash = result.payment_cred().has_script_hash()
            ? result.payment_cred().to_scripthash()?.to_hex()
            : result.payment_cred().to_keyhash()?.to_hex();

          expect(paymentHash).toBe(testCase.keyHashes.payment);
        }
      });

      it(`should parse ${network} reward address and extract correct stake key hash`, () => {
        const bech32 = addresses.reward;
        const addressObj = Address.from_bech32(bech32);
        const hex = addressObj.to_hex();

        for (const address of [bech32, addressObj, hex]) {
          const result = resolveAddress({ address });
          assert(isOk(result), "Expected resolveAddress to succeed");
          assert(result instanceof RewardAddress, "Expected RewardAddress");

          expect(resolveAddress({ address: result })).toBe(result);

          const stakeHash = result.payment_cred()?.has_script_hash()
            ? result.payment_cred().to_scripthash()?.to_hex()
            : result.payment_cred()?.to_keyhash()?.to_hex();

          expect(stakeHash).toBe(testCase.keyHashes.stake);
        }
      });
    }
  });
}

it("should return error for invalid address", () => {
  const result = resolveAddress({ address: "invalid_address" });
  assert(isErr(result), "Expected resolveAddress to fail");
  expect(result.message).toContain("Invalid address");
});
