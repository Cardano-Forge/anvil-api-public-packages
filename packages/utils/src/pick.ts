import type { Prettify } from "./prettify";

export function pick<T extends object, K extends ReadonlyArray<keyof T>>(
  obj: T,
  keys: readonly [...K],
): Prettify<Pick<T, K[number]>> {
  return keys.reduce(
    (acc, key) => {
      acc[key] = obj[key];
      return acc;
    },
    {} as Pick<T, K[number]>,
  );
}
