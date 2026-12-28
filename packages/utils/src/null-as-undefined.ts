type NullAsUndefined<T> = T extends null
  ? undefined
  : T extends Array<infer U>
    ? Array<NullAsUndefined<U>>
    : T extends Record<string, unknown>
      ? { [K in keyof T]: NullAsUndefined<T[K]> }
      : T;

export function nullAsUndefined<T>(obj: T): NullAsUndefined<T> {
  if (obj === null) {
    return undefined as NullAsUndefined<T>;
  }
  if (obj === undefined) {
    return undefined as NullAsUndefined<T>;
  }
  if (Array.isArray(obj)) {
    return obj.map((item) => nullAsUndefined(item)) as NullAsUndefined<T>;
  }
  if (typeof obj !== "object") {
    return obj as NullAsUndefined<T>;
  }

  const result = { ...obj } as Record<string | number | symbol, unknown>;

  for (const [key, value] of Object.entries(result)) {
    if (value === null) {
      result[key] = undefined;
      continue;
    }
    if (typeof value === "object") {
      result[key] = nullAsUndefined(value);
    }
  }
  return result as NullAsUndefined<T>;
}
