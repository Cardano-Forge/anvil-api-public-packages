import type { Result } from "trynot";
import { err } from "./err";

// biome-ignore lint/suspicious/noExplicitAny: Any JSON can be parsed
export function jsonParse(obj?: unknown): Result<any> {
  try {
    if (typeof obj !== "string") {
      throw new Error(`Expected string, got ${typeof obj}`);
    }
    return JSON.parse(obj);
  } catch (error) {
    return err(error, "Unable to parse value into JSON");
  }
}
