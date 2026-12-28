import { type KeptKey, convertKeys } from "./convert-keys";
import type { Prettify } from "./prettify";

/** Converts kebab-case or snake_case strings to camelCase */
export function camelCase(input: string): string {
  const res = input.replace(/([-_][a-z])/g, (group) => {
    return group.toUpperCase().replace("-", "").replace("_", "");
  });
  return res.charAt(0).toLowerCase() + res.slice(1);
}

type SnakeToCamelCase<S extends string> = S extends `${infer T}_${infer U}`
  ? `${T}${Capitalize<SnakeToCamelCase<U>>}`
  : S;

export type KeysToCamelCase<T> = T extends readonly unknown[]
  ? { [Index in keyof T]: KeysToCamelCase<T[Index]> }
  : T extends object
    ? {
        [Key in keyof T as Key extends KeptKey
          ? Key
          : SnakeToCamelCase<Key & string>]: Key extends `$${string}`
          ? T[Key]
          : KeysToCamelCase<T[Key]>;
      }
    : T;

/**
 * Recursively converts all keys of an object from kebab-case or snake_case strings to camelCase.
 * Non-object inputs are returned as is.
 */
export function camelCaseKeys<T>(input: T): Prettify<KeysToCamelCase<T>> {
  return convertKeys(input, { convertKey: camelCase }) as Prettify<KeysToCamelCase<T>>;
}

export type PascalToCamelCase<T extends string> = T extends `${infer Head}${infer Tail}`
  ? `${Uncapitalize<Head>}${Tail}`
  : never;

export function pascalToCamelCase<T extends string>(input: T): PascalToCamelCase<T> {
  let result: string;
  if (input.length === 0) {
    result = input;
  } else {
    result = `${input[0].toLowerCase()}${input.slice(1)}`;
  }
  return result as unknown as PascalToCamelCase<T>;
}
