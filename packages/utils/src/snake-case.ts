import { type KeptKey, convertKeys } from "./convert-keys";

/** Converts camelCase strings to snake_case. The type is right for camelCase input only */
export function snakeCase<T extends string>(input: T) {
  return input
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2") // camelCase to snake_case
    .replace(/-/g, "_") // kebab-case to snake_case
    .toLowerCase() as SnakeCase<T>;
}

type SnakeCase<S extends string> = S extends `${infer Head}${infer Tail}`
  ? `${Head extends Lowercase<Head> ? Head : `_${Lowercase<Head>}`}${SnakeCase<Tail>}`
  : S;

export type KeysToSnakeCase<T> = T extends readonly unknown[]
  ? { [Index in keyof T]: KeysToSnakeCase<T[Index]> }
  : T extends object
    ? {
        [Key in keyof T as Key extends KeptKey
          ? Key
          : SnakeCase<Key & string>]: Key extends `$${string}` ? T[Key] : KeysToSnakeCase<T[Key]>;
      }
    : T;

/** Recursively converts all keys of an object from camelCase strings to snake_case */
export function snakeCaseKeys<T>(input: T): KeysToSnakeCase<T> {
  return convertKeys(input, { convertKey: snakeCase }) as KeysToSnakeCase<T>;
}
