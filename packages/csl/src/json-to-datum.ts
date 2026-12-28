import { err } from "@ada-anvil/utils";
import {
  BigNum,
  ConstrPlutusData,
  BigInt as CslBigInt,
  PlutusData,
  PlutusList,
} from "@emurgo/cardano-serialization-lib-nodejs-gc";
import { type Result, unwrap } from "trynot";
import { parsePlutusData } from "./parse-plutus-data";

export function jsonToDatum(metadata: unknown, extraDatum?: unknown): Result<ConstrPlutusData> {
  try {
    const plutusList = PlutusList.new();

    plutusList.add(unwrap(parsePlutusData(metadata)));

    const version = PlutusData.new_integer(CslBigInt.one());
    plutusList.add(version);

    if (extraDatum) {
      if (typeof extraDatum === "string") {
        plutusList.add(unwrap(PlutusData.from_hex(extraDatum)));
      } else {
        plutusList.add(unwrap(parsePlutusData(extraDatum)));
      }
    }

    return ConstrPlutusData.new(BigNum.zero(), plutusList);
  } catch (error) {
    return err(error, "Failed to convert json to datum");
  }
}
