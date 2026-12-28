/**
 * Deeply compares two objects.
 * @returns true if they are strictly equal
 */
export function compare<T>(objA: T, objB: T): boolean {
  if (Object.is(objA, objB)) {
    return true;
  }

  if (typeof objA !== "object" || objA === null || typeof objB !== "object" || objB === null) {
    return false;
  }

  if (objA instanceof Map && objB instanceof Map) {
    if (objA.size !== objB.size) return false;
    for (const [key, value] of objA) {
      if (!compare(value, objB.get(key))) {
        return false;
      }
    }
    return true;
  }

  if (objA instanceof Set && objB instanceof Set) {
    if (objA.size !== objB.size) return false;
    return compare(Array.from(objA), Array.from(objB));
  }

  if (Array.isArray(objA) && Array.isArray(objB)) {
    if (objA.length !== objB.length) return false;
    for (let i = 0; i < objA.length; i++) {
      if (!compare(objA[i], objB[i])) {
        return false;
      }
    }
    return true;
  }

  const keysA = Object.keys(objA);

  if (keysA.length !== Object.keys(objB).length) {
    return false;
  }

  for (const keyA of keysA) {
    if (!Object.prototype.hasOwnProperty.call(objB, keyA as string)) {
      return false;
    }

    const valueA = objA[keyA as keyof T];
    const valueB = objB[keyA as keyof T];

    if (!compare(valueA, valueB)) {
      return false;
    }
  }
  return true;
}
