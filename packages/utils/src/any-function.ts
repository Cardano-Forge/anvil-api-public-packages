// biome-ignore lint/suspicious/noExplicitAny:
export type AnyFunction<T = any> = (...args: any[]) => T;
