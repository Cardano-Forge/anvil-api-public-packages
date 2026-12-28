import { err, stringToHex } from "@ada-anvil/utils";
import {
  BigNum,
  ConstrPlutusData,
  BigInt as CslBigInt,
  PlutusData,
  PlutusList,
  PlutusMap,
  PlutusMapValues,
} from "@emurgo/cardano-serialization-lib-nodejs-gc";
import { type Result, unwrap } from "trynot";

export function parsePlutusData(data: unknown): Result<PlutusData> {
  try {
    if (typeof data === "string" && data.startsWith("0x")) {
      return PlutusData.new_bytes(Buffer.from(data.slice(2), "hex"));
    }

    if (typeof data === "string") {
      return PlutusData.new_bytes(Buffer.from(stringToHex(data), "hex"));
    }

    if (typeof data === "number" && Number.isInteger(data)) {
      return PlutusData.new_integer(CslBigInt.from_str(String(data)));
    }

    if (typeof data === "number") {
      return PlutusData.new_bytes(Buffer.from(stringToHex(data.toString()), "hex"));
    }

    if (typeof data === "boolean") {
      return PlutusData.new_integer(data ? CslBigInt.one() : CslBigInt.from_str("0"));
    }

    if (Array.isArray(data)) {
      const plutusList = PlutusList.new();
      for (const value of data) {
        if (value !== undefined && value !== null) {
          plutusList.add(unwrap(parsePlutusData(value)));
        }
      }
      return PlutusData.new_list(plutusList);
    }

    if (typeof data === "object" && data !== null && "constructor" in data && "fields" in data) {
      const plutusList = PlutusList.new();
      if (Array.isArray(data.fields) || typeof data.fields === "string") {
        for (const value of data.fields) {
          if (value !== undefined && value !== null) {
            plutusList.add(unwrap(parsePlutusData(value)));
          }
        }
      }
      const constr = ConstrPlutusData.new(BigNum.from_str(String(data.constructor)), plutusList);
      return PlutusData.new_constr_plutus_data(constr);
    }

    const plutusMap = PlutusMap.new();

    if (typeof data === "object" && data !== null) {
      for (const [key, value] of Object.entries(data)) {
        const bytesKey = PlutusData.new_bytes(Buffer.from(stringToHex(key), "hex"));
        if (value !== undefined && value !== null) {
          const values = PlutusMapValues.new();
          values.add(unwrap(parsePlutusData(value)));
          plutusMap.insert(bytesKey, values);
        }
      }
    }

    return PlutusData.new_map(plutusMap);
  } catch (error) {
    return err(error, "Failed to parse plutus data");
  }
}
