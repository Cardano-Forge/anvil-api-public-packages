import {
  type GeneralTransactionMetadata,
  type TransactionMetadatum,
  TransactionMetadatumKind,
} from "@emurgo/cardano-serialization-lib-nodejs-gc";
import { cslListToArr } from "./csl-list";

export function parseMetadata(metadata: GeneralTransactionMetadata): Record<string, unknown> {
  const res: Record<string, unknown> = {};

  const keys = metadata.keys();
  for (let keyIdx = 0; keyIdx < keys.len(); keyIdx++) {
    const key = keys.get(keyIdx);
    const value = metadata.get(key);
    if (value) {
      res[key.to_js_value()] = parseMetadataValue(value);
    }
  }

  return res;
}

function parseMetadataValue(value: TransactionMetadatum): unknown {
  switch (value.kind()) {
    case TransactionMetadatumKind.MetadataMap: {
      const map = value.as_map();
      const res: Record<string, unknown> = {};
      const keys = map.keys();
      for (let keyIdx = 0; keyIdx < keys.len(); keyIdx++) {
        const key = keys.get(keyIdx);
        const value = map.get(key);
        if (value) {
          const parsedKey = parseMetadataValue(key);
          res[parsedKey as string] = parseMetadataValue(value);
        }
      }
      return res;
    }
    case TransactionMetadatumKind.MetadataList: {
      return cslListToArr(value.as_list(), parseMetadataValue);
    }
    case TransactionMetadatumKind.Int: {
      return value.as_int().to_js_value();
    }
    case TransactionMetadatumKind.Bytes: {
      return Buffer.from(value.as_bytes()).toString("hex");
    }
    case TransactionMetadatumKind.Text: {
      return value.as_text();
    }
  }
}
