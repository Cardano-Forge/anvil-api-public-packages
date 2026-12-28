import { err } from "@ada-anvil/utils";
import type { Result } from "trynot";

export function getScriptSize(scriptCodeCbor?: string | null): Result<number> {
  if (!scriptCodeCbor?.length) {
    return new Error("Missing script code");
  }
  try {
    const size = Buffer.from(scriptCodeCbor, "hex").byteLength;
    return size;
  } catch (error) {
    return err(error, `Invalid cbor script code ${scriptCodeCbor}`);
  }
}
