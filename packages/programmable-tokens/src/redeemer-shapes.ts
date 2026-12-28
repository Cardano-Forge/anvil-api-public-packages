import { cip113Definitions } from "./cip113-definitions";
import type { Redeemer, RedeemerShape } from "./redeemer";
import { substdDefinitions } from "./substd-definitions";

export const redeemerShapes = {
  programmableLogicBase: {
    schema: { $ref: "#/definitions/types~1BaseSpendRedeemer" },
    definitions: cip113Definitions,
  },
  programmableLogicGlobal: {
    schema: { $ref: "#/definitions/types~1ProgrammableLogicGlobalRedeemer" },
    definitions: cip113Definitions,
  },
  transfer: {
    schema: { $ref: "#/definitions/types~1TransferRedeemer" },
    definitions: cip113Definitions,
  },
  thirdParty: {
    schema: { $ref: "#/definitions/types~1ThirdPartyRedeemer" },
    definitions: cip113Definitions,
  },
  issuanceLogic: {
    schema: { $ref: "#/definitions/types~1IssuanceLogicRedeemer" },
    definitions: cip113Definitions,
  },
  issuanceMint: {
    schema: { $ref: "#/definitions/types~1IssuanceMintRedeemer" },
    definitions: cip113Definitions,
  },
  coreRules: {
    schema: { $ref: "#/definitions/core_rules~1CoreRulesRedeemer" },
    definitions: substdDefinitions,
  },
  enforcement: {
    schema: { $ref: "#/definitions/enforcement~1EnforcementRedeemer" },
    definitions: substdDefinitions,
  },
  mintingLogic: {
    schema: { $ref: "#/definitions/minting_logic~1MintingLogicRedeemer" },
    definitions: substdDefinitions,
  },
} satisfies Record<string, RedeemerShape>;

/** Constructor 0 without fields, for the scripts that ignore their redeemer */
export const voidRedeemer: Redeemer = {
  value: "d87980",
  shape: { schema: { $ref: "#/definitions/Data" }, definitions: substdDefinitions },
};
