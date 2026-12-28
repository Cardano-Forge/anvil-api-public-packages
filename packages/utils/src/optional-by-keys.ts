import type { Prettify } from "./prettify";

export type OptionalByKeys<T, U extends keyof T> = Prettify<
  Omit<T, U> & {
    [K in U]?: NonNullable<T[K]>;
  }
>;
