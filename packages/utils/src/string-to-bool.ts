export function stringToBool(boolString: string | boolean) {
  return typeof boolString === "boolean" ? boolString : boolString === "true";
}
