import { err, parseAssetName } from "@ada-anvil/utils";
import {
  Address,
  AssetName,
  Assets,
  BigNum,
  DataCost,
  MultiAsset,
  ScriptHash,
  TransactionOutput,
  Value,
  min_ada_for_output,
} from "@emurgo/cardano-serialization-lib-nodejs-gc";
import type { Result } from "trynot";
import type { Asset } from "./from-value";

export type ToValueOpts = {
  coinsPerUtxoSize?: string | null;
};

export type PartialParsedValue = {
  lovelace?: string | number | bigint;
  assets?: Asset[];
};

export function toValue(parsed: PartialParsedValue, opts: ToValueOpts = {}): Result<Value> {
  try {
    const policies = parsed.assets?.map((asset) => asset.policyId) ?? [];

    if (!policies.length && parsed.lovelace) {
      return Value.new(BigNum.from_str(String(Math.max(1_000_000, Number(parsed.lovelace)))));
    }

    const multiAsset = MultiAsset.new();

    for (const policy of policies) {
      const policyAssets = parsed.assets?.filter((asset) => asset.policyId === policy) ?? [];
      const assetsValue = Assets.new();
      for (const asset of policyAssets) {
        assetsValue.insert(
          AssetName.new(Buffer.from(parseAssetName(asset.assetName), "hex")),
          BigNum.from_str(String(asset.quantity)),
        );
      }
      multiAsset.insert(ScriptHash.from_bytes(Buffer.from(policy, "hex")), assetsValue);
    }

    const res = Value.new(BigNum.from_str(parsed.lovelace ? String(parsed.lovelace) : "0"));
    res.set_multiasset(multiAsset);

    if (opts.coinsPerUtxoSize) {
      const value = Value.new_from_assets(multiAsset);
      const output = TransactionOutput.new(
        Address.from_bech32(
          // This is a random long address to calculate a high min ada value
          "addr_test1qqddk2sgqplpj0rt2ks935ylckq8v8ve58nkxx89vrx455pa2td7krjzyv64kk07ml0q573z2wfdpv9vgsawu335r2rsg0e8cq",
        ),
        value,
      );

      const minAda = min_ada_for_output(
        output,
        DataCost.new_coins_per_byte(BigNum.from_str(String(opts.coinsPerUtxoSize))),
      );

      if (parsed.lovelace) {
        res.set_coin(minAda.checked_add(BigNum.from_str(String(parsed.lovelace))));
      } else {
        res.set_coin(minAda);
      }
    }

    return res;
  } catch (error) {
    return err(error, "Failed to convert assets to value");
  }
}
