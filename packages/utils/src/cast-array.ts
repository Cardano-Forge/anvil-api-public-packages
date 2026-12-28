export function castArray<T>(input: T | T[] | undefined): T[];
export function castArray<T>(input: T | T[]): T[];
export function castArray<T>(input: T | T[] | undefined): T[] {
  if (Array.isArray(input)) return input;
  const result: T[] = [];
  if (input !== undefined) result.push(input);
  return result;
}
