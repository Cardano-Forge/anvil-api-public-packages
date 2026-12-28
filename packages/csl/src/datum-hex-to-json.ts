import { err } from "@ada-anvil/utils";
import { PlutusData } from "@emurgo/cardano-serialization-lib-nodejs-gc";
import type { Result } from "trynot";

export type DatumJson = {
  metadata: {
    attributes?: object;
    [key: string]: unknown;
  };
  extra?: object;
};

export function datumHexToJson(datumHex: string): Result<DatumJson> {
  try {
    const datum = PlutusData.from_hex(datumHex);
    const jsonDatum = JSON.parse(datum.to_json(0));
    if (!jsonDatum.fields) {
      return new Error("Missing datum fields");
    }
    const [metadata, _version, extra] = jsonDatum.fields;
    if (!metadata) {
      return new Error("Missing datum fields metadata");
    }
    return {
      metadata,
      extra,
    };
  } catch (error) {
    return err(error, "Failed to convert datum into json");
  }
}
