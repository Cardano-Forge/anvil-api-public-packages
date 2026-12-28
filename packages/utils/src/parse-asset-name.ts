import { encodePolicyLabel } from "./policy-label-encoding";
import { stringToHex } from "./string-to-hex";

export function parseAssetName(
  str:
    | string
    | {
        name: string;
        label?: number | undefined;
        format?: "hex" | "utf8" | undefined;
      },
) {
  if (typeof str === "string") {
    return str;
  }
  const labelPrefix = str.label ? encodePolicyLabel(str.label) : "";
  if (str.format === "hex") {
    return `${labelPrefix}${str.name}`;
  }
  return `${labelPrefix}${stringToHex(str.name)}`;
}
