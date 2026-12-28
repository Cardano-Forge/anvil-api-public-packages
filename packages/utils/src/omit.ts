import type { Prettify } from "./prettify";

export function omit<T extends object, K extends ReadonlyArray<keyof T>>(
  obj: T,
  keys: readonly [...K],
): Prettify<Omit<T, K[number]>> {
  const res = Object.assign({}, obj);
  for (const key of keys) {
    delete res[key];
  }
  return res;
}
