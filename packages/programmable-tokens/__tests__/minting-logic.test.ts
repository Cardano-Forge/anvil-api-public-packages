import type { Network } from "@ada-anvil/utils";
import { unwrap } from "trynot";
import { describe, expect, it } from "vitest";
import {
  type MintingLogicRedeemer,
  parseMintingLogicRedeemer,
  serializeMintingLogicRedeemer,
} from "../src/minting-logic";

const network: Network = "preprod";

const registryNodes: MintingLogicRedeemer["registryNode"][] = [
  { __variant: "RegistryNodeInReferenceInputs", __data: { index: 1 } },
  { __variant: "RegistryNodeCreated", __data: { outputIndex: 2 } },
  { __variant: "RegistryNodeUpdated", __data: { inputIndex: 3 } },
];

describe("parseMintingLogicRedeemer", () => {
  it.each(registryNodes)(
    "should parse a serialized redeemer with a $__variant registry node",
    (registryNode) => {
      const mintingLogicRedeemer: MintingLogicRedeemer = {
        registryNode,
        config: { __variant: "ConfigInInputs", __data: { index: 4 } },
      };

      const redeemerHex = unwrap(serializeMintingLogicRedeemer(mintingLogicRedeemer, { network }));

      expect(unwrap(parseMintingLogicRedeemer(redeemerHex, { network }))).toStrictEqual(
        mintingLogicRedeemer,
      );
    },
  );
});
