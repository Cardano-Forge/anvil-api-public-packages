export function stringToHex(str: string): string {
  return Buffer.from(str, "utf8").toString("hex");
}

/** Reads each byte as one character when the bytes are not valid UTF-8 */
export function hexToString(hex: string): string {
  const bytes = Buffer.from(hex, "hex");
  try {
    return new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes);
  } catch {
    return bytes.toString("latin1");
  }
}
