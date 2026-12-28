/**
 * Splits a string or array into chunks of the specified length.
 *
 * @example
 * chunk('hello', 2)  // returns ['he', 'll', 'o']
 * chunk([1, 2, 3, 4], 2)  // returns [[1, 2], [3, 4]]
 * chunk([1, 2, 3, 4, 5], 2)  // returns [[1, 2], [3, 4], [5]]
 */
export function chunk(str: string, length: number): string[];
export function chunk<T>(arr: T[], length: number): T[][];
export function chunk(obj: unknown[] | string, length: number): (unknown[] | string)[] {
  if (!Number.isInteger(length) || length < 1) {
    return [];
  }

  if (typeof obj !== "string" && !Array.isArray(obj)) {
    return [];
  }

  const chunks = [];
  let nextChunk = [];
  for (const item of obj) {
    nextChunk.push(item);
    if (nextChunk.length === length) {
      chunks.push(typeof obj === "string" ? nextChunk.join("") : nextChunk);
      nextChunk = [];
    }
  }

  if (nextChunk.length > 0) {
    chunks.push(typeof obj === "string" ? nextChunk.join("") : nextChunk);
  }

  return chunks;
}
