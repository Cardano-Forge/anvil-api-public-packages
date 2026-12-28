import { err } from "@ada-anvil/utils";
import type { Value } from "@emurgo/cardano-serialization-lib-nodejs-gc";
import type { Result } from "trynot";
import z from "zod";

export type Asset = {
  policyId: string;
  assetName:
    | string
    | {
        name: string;
        label?: number | undefined;
        format?: "hex" | "utf8" | undefined;
      };
  quantity: string | number | bigint;
};

export type ParsedValue = {
  lovelace: number | bigint | string;
  assets: Asset[];
};

export const fromValueOutputSchema = z.object({
  lovelace: z.bigint().describe("Total lovelace held, serialised as a decimal string."),
  assets: z
    .array(
      z.object({
        policyId: z.string().describe("Policy id (56-char hex)."),
        assetName: z
          .string()
          .describe("Asset-name bytes as hex, including any CIP-68 label prefix; may be empty."),
        quantity: z.bigint().describe("Amount held, serialised as a decimal string."),
      }),
    )
    .describe("One entry per distinct native asset; empty when none."),
});
export type FromValueOutput = z.infer<typeof fromValueOutputSchema>;

export function fromValue(value: Value): Result<FromValueOutput> {
  try {
    const res: FromValueOutput = {
      lovelace: BigInt(0),
      assets: [],
    };

    const lovelace = value.coin().to_str();
    if (lovelace.length) {
      res.lovelace = BigInt(lovelace);
    }

    const multiasset = value.multiasset();
    if (!multiasset) {
      return res;
    }

    const scriptHashes = multiasset.keys();
    if (!scriptHashes) {
      return res;
    }

    for (let s = 0; s < scriptHashes.len(); s++) {
      const scriptHash = scriptHashes.get(s);
      const policyAssets = multiasset.get(scriptHash);
      if (!policyAssets) {
        continue;
      }

      const assetNames = policyAssets.keys();
      for (let a = 0; a < assetNames.len(); a++) {
        const assetName = assetNames.get(a);
        const quantity = BigInt(multiasset.get_asset(scriptHash, assetName).to_str());
        const scriptHashHex = Buffer.from(scriptHash.to_bytes()).toString("hex");
        const assetNameHex = Buffer.from(assetName.name()).toString("hex");
        res.assets.push({
          policyId: scriptHashHex,
          assetName: assetNameHex,
          quantity,
        });
      }
    }

    return res;
  } catch (error) {
    return err(error, "Failed to convert value to assets");
  }
}
