export type ExtractArrays<T> = {
  [TKey in keyof T as T[TKey] extends Array<infer _> ? TKey : never]: T[TKey];
};
