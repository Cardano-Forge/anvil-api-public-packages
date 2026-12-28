import { entries, err, serializeMetadata } from "@ada-anvil/utils";
import {
  AuxiliaryData,
  type AuxiliaryDataHash,
  BigNum,
  GeneralTransactionMetadata,
  MetadataJsonSchema,
  encode_json_str_to_metadatum,
  hash_auxiliary_data,
} from "@emurgo/cardano-serialization-lib-nodejs-gc";
import type { Result } from "trynot";

export type Auxiliary = {
  data: AuxiliaryData;
  hash: AuxiliaryDataHash;
};

export function metaToAuxiliary<T extends object>(metadata: T): Result<Auxiliary> {
  try {
    const data = AuxiliaryData.new();
    const generalMetadata = GeneralTransactionMetadata.new();
    for (const [key, val] of entries(metadata)) {
      const metadata = encode_json_str_to_metadatum(
        JSON.stringify(serializeMetadata(val)),
        MetadataJsonSchema.NoConversions,
      );
      generalMetadata.insert(BigNum.from_str(key.toString()), metadata);
    }
    data.set_metadata(generalMetadata);
    const hash = hash_auxiliary_data(data);

    return {
      data,
      hash,
    };
  } catch (error) {
    return err(error, "Failed to convert meta to auxiliary");
  }
}
