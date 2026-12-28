/** `__variant`, `__data` and `$index` keep their name, and the value of a `$` key keeps its keys */
export type KeptKey = `__${string}` | `$${string}`;

export function convertKeys(input: unknown, ctx: { convertKey: (key: string) => string }): unknown {
  if (Array.isArray(input)) {
    const converted: unknown[] = [];
    for (const item of input) converted.push(convertKeys(item, ctx));
    return converted;
  }
  if (typeof input !== "object" || input === null) {
    return input;
  }

  const converted: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input)) {
    if (key.startsWith("$")) {
      converted[key] = value;
    } else if (key.startsWith("__")) {
      converted[key] = convertKeys(value, ctx);
    } else {
      converted[ctx.convertKey(key)] = convertKeys(value, ctx);
    }
  }
  return converted;
}
