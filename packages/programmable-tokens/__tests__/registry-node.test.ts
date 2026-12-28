import type { Network } from "@ada-anvil/utils";
import { unwrap } from "trynot";
import { describe, expect, it } from "vitest";
import { parseRegistryNodeDatum } from "../src/registry-node";

const network: Network = "preprod";

describe("parseRegistryNodeDatum", () => {
  it("should read the registry head, whose credentials are empty verification keys", () => {
    // The fields of the preprod registry head
    const headDatum =
      "d8799f40581c00e482fb539cc389cd5b05f0447066cd9f67d634d1224a98a803d34bd8799f40ffd8799f40ffd8799f40ffd8799f40ff40ff";
    const emptyKey = { type: "key", hash: "" };
    expect(unwrap(parseRegistryNodeDatum(headDatum, { network }))).toStrictEqual({
      key: "",
      next: "00e482fb539cc389cd5b05f0447066cd9f67d634d1224a98a803d34b",
      mintingLogicScript: emptyKey,
      transferLogicScript: emptyKey,
      thirdPartyLogicScript: emptyKey,
      unfrackingLogicScript: emptyKey,
      globalStateCs: "",
    });
  });
});
