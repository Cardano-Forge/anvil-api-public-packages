import { Language } from "@emurgo/cardano-serialization-lib-nodejs-gc";
import type { Result } from "trynot";

export function getPlutusVersion(input?: string | null): Result<Language> {
  if (!input?.length) {
    return new Error("Missing plutus version");
  }
  const lowerCase = input.toLowerCase();
  if (lowerCase.endsWith("1")) {
    return Language.new_plutus_v1();
  }
  if (lowerCase.endsWith("2")) {
    return Language.new_plutus_v2();
  }
  if (lowerCase.endsWith("3")) {
    return Language.new_plutus_v3();
  }
  return new Error(`${lowerCase} is not a valid plutus version`);
}
