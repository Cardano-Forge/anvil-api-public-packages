export function findCauseRec<TClass>(
  error: unknown,
  // biome-ignore lint/suspicious/noExplicitAny: matches any constructor signature
  Class: new (...args: any[]) => TClass,
): TClass | undefined {
  if (error instanceof Class) {
    return error;
  }
  if (error instanceof Error) {
    return findCauseRec(error.cause, Class);
  }
  return undefined;
}
