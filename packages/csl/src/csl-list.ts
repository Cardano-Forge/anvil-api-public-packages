export type CslList<T> = {
  len(): number;
  get(index: number): T;
};

export function cslListToArr<T, U>(list: CslList<T>, fn: (item: T) => U): U[];
export function cslListToArr<T, U>(
  list: CslList<T> | undefined,
  fn: (item: T) => U,
): U[] | undefined;
export function cslListToArr<T>(list: CslList<T>): T[];
export function cslListToArr<T>(list: CslList<T> | undefined): T[] | undefined;
export function cslListToArr<T, U>(list: CslList<T>, fn?: (item: T) => U): (T | U)[];
export function cslListToArr<T, U>(
  list: CslList<T> | undefined,
  fn?: (item: T) => U,
): (T | U)[] | undefined;
export function cslListToArr<T, U>(
  list: CslList<T> | undefined,
  fn?: (item: T) => U,
): (T | U)[] | undefined {
  if (!list) return undefined;
  const result: (T | U)[] = [];
  for (let i = 0; i < list.len(); i++) {
    const item = list.get(i);
    if (fn) {
      result.push(fn(item));
    } else {
      result.push(item);
    }
  }
  return result;
}

export function cslListToSet<T, U>(list: CslList<T>, fn: (item: T) => U): Set<U>;
export function cslListToSet<T, U>(
  list: CslList<T> | undefined,
  fn: (item: T) => U,
): Set<U> | undefined;
export function cslListToSet<T>(list: CslList<T>): Set<T>;
export function cslListToSet<T>(list: CslList<T> | undefined): Set<T> | undefined;
export function cslListToSet<T, U>(list: CslList<T>, fn?: (item: T) => U): Set<T | U>;
export function cslListToSet<T, U>(
  list: CslList<T> | undefined,
  fn?: (item: T) => U,
): Set<T | U> | undefined;
export function cslListToSet<T, U>(
  list: CslList<T> | undefined,
  fn?: (item: T) => U,
): Set<T | U> | undefined {
  if (!list) return undefined;
  const result = new Set<T | U>();
  for (let i = 0; i < list.len(); i++) {
    const item = list.get(i);
    if (fn) {
      result.add(fn(item));
    } else {
      result.add(item);
    }
  }
  return result;
}
