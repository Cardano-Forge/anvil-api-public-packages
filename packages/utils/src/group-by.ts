export function groupBy<T>(arr: T[], predicate: (item: T) => boolean): [T[], T[]];
export function groupBy<T, R extends string | number | symbol>(
  arr: T[],
  predicate: (item: T) => R,
): Map<R, T[]>;
export function groupBy<T>(
  arr: T[],
  predicate: (item: T) => string | number | symbol | boolean,
): [T[], T[]] | Map<string | number | symbol, T[]> {
  const first = arr[0];
  if (first && typeof predicate(first) === "boolean") {
    const truthy: T[] = [];
    const falsy: T[] = [];
    for (const item of arr) {
      if (predicate(item)) {
        truthy.push(item);
      } else {
        falsy.push(item);
      }
    }

    return [truthy, falsy];
  }

  const grouped = new Map<string | number | symbol, T[]>();
  for (const item of arr) {
    const key = predicate(item) as string | number | symbol;
    if (!grouped.has(key)) {
      grouped.set(key, []);
    }
    grouped.get(key)?.push(item);
  }

  return grouped;
}
