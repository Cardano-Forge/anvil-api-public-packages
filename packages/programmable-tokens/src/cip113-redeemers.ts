import type { KeysToCamelCase } from "@ada-anvil/utils";
import { z } from "zod";

const issuanceLogicRedeemerSchema = z.array(
  z.tuple([
    z.string(),
    z.object({
      __variant: z.enum(["RefInput", "OutputIndex"]),
      __data: z.object({ index: z.number() }),
    }),
  ]),
);
export type IssuanceLogicRedeemer = KeysToCamelCase<z.infer<typeof issuanceLogicRedeemerSchema>>;

const issuanceMintRedeemerSchema = z.object({ params_idx: z.number() });
export type IssuanceMintRedeemer = KeysToCamelCase<z.infer<typeof issuanceMintRedeemerSchema>>;

const programmableLogicBaseRedeemerSchema = z.object({
  params_idx: z.number(),
  wdrl_idx: z.number(),
});
export type ProgrammableLogicBaseRedeemer = KeysToCamelCase<
  z.infer<typeof programmableLogicBaseRedeemerSchema>
>;

const programmableLogicGlobalRedeemerSchema = z.union([
  z.literal("TransferAct"),
  z.literal("ThirdPartyAct"),
  z.literal("UnfrackingAct"),
]);
export type ProgrammableLogicGlobalRedeemer = KeysToCamelCase<
  z.infer<typeof programmableLogicGlobalRedeemerSchema>
>;

const thirdPartyRedeemerSchema = z.object({
  registry_node_idx: z.number(),
  outputs_start_idx: z.number(),
});
export type ThirdPartyRedeemer = KeysToCamelCase<z.infer<typeof thirdPartyRedeemerSchema>>;

const transferRedeemerSchema = z.object({
  proofs: z.array(
    z.object({
      __variant: z.enum(["TokenExists", "TokenDoesNotExist"]),
      __data: z.object({ node_idx: z.number() }),
    }),
  ),
});
export type TransferRedeemer = KeysToCamelCase<z.infer<typeof transferRedeemerSchema>>;
