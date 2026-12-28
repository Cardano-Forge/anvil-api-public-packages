import type { Network } from "@ada-anvil/utils";
import { unwrap } from "trynot";
import { describe, expect, it } from "vitest";
import {
  type CoreRulesRedeemer,
  parseCoreRulesRedeemer,
  serializeCoreRulesRedeemer,
} from "../src/core-rules";

const network: Network = "preprod";

describe("parseCoreRulesRedeemer", () => {
  it("should parse a serialized redeemer with a checked policy", () => {
    const coreRulesRedeemer: CoreRulesRedeemer = {
      policies: [
        {
          __variant: "Checked",
          __data: {
            registryNodeIndex: 1,
            config: { __variant: "ConfigInReferenceInputs", __data: { index: 2 } },
            ownersReceivingProofs: [
              {
                credential: { __variant: "VerificationKey", __data: "a1".repeat(28) },
                denyProofs: [3, 4],
                allowProof: 5,
              },
            ],
            ownersSendingProofs: [],
            scriptsReceivingProofs: [],
            scriptsSendingProofs: [
              {
                credential: { __variant: "Script", __data: "c0".repeat(28) },
                denyProofs: [],
                allowProof: 6,
              },
            ],
            inputs: [{ ownerIndex: 7, scriptIndex: 8 }],
            outputs: [{ ownerIndex: 9, scriptIndex: 10 }],
          },
        },
      ],
    };

    const redeemerHex = unwrap(serializeCoreRulesRedeemer(coreRulesRedeemer, { network }));

    expect(unwrap(parseCoreRulesRedeemer(redeemerHex, { network }))).toStrictEqual(
      coreRulesRedeemer,
    );
  });

  it("should parse a serialized redeemer with a skipped policy", () => {
    const coreRulesRedeemer: CoreRulesRedeemer = {
      policies: [{ __variant: "Skipped", __data: { registryNodeIndex: 1 } }],
    };

    const redeemerHex = unwrap(serializeCoreRulesRedeemer(coreRulesRedeemer, { network }));

    expect(unwrap(parseCoreRulesRedeemer(redeemerHex, { network }))).toStrictEqual(
      coreRulesRedeemer,
    );
  });
});
