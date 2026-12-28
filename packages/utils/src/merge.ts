import { entries } from "./entries";
import type { IsKeyOptional } from "./is-key-optional";
import { isObject } from "./is-object";
import type { Prettify } from "./prettify";

export function merge<A extends object, B extends object>(a: A, b: B): Merge<A, B> {
  // biome-ignore lint/suspicious/noExplicitAny:
  const merged: any = Object.assign({}, a);
  for (const [bKey, bValue] of entries(b)) {
    const aKey = bKey as unknown as keyof A;
    const aValue = a[aKey];
    if (isObject(aValue) && isObject(bValue)) {
      merged[aKey] = merge(aValue, bValue);
    } else {
      merged[aKey] = bValue;
    }
  }
  return merged;
}

export type Merge<T, U> = Prettify<
  {
    [Key in keyof Omit<T, keyof U>]: T[Key];
  } & {
    [Key in keyof U]: U[Key] extends infer UV
      ? Key extends keyof T
        ? UV extends Record<string, unknown>
          ? T[Key] extends Record<string, unknown>
            ? Merge<T[Key], UV>
            : IsKeyOptional<U, Key> extends true
              ? T[Key] | UV
              : UV
          : IsKeyOptional<U, Key> extends true
            ? T[Key] | UV
            : UV
        : UV
      : never;
  }
>;
