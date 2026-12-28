import type { Network } from "@ada-anvil/utils";
import { unwrap } from "trynot";
import { describe, expect, it } from "vitest";
import {
  type EnforcementRedeemer,
  parseEnforcementRedeemer,
  serializeEnforcementRedeemer,
} from "../src/enforcement";

const network: Network = "preprod";

const configs: EnforcementRedeemer["config"][] = [
  { __variant: "ConfigInReferenceInputs", __data: { index: 3 } },
  { __variant: "ConfigInInputs", __data: { index: 4 } },
];

describe("parseEnforcementRedeemer", () => {
  it.each(configs)("should parse a serialized redeemer with a $__variant config", (config) => {
    const enforcementRedeemer: EnforcementRedeemer = {
      protocolParamsIndex: 1,
      thirdPartyRedeemerIndex: 2,
      config,
    };

    const redeemerHex = unwrap(serializeEnforcementRedeemer(enforcementRedeemer, { network }));

    expect(unwrap(parseEnforcementRedeemer(redeemerHex, { network }))).toStrictEqual(
      enforcementRedeemer,
    );
  });
});
