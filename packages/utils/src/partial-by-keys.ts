import type { Prettify } from "./prettify";

export type PartialByKeys<T, U extends keyof T> = Prettify<Omit<T, U> & Partial<Pick<T, U>>>;
