import { z } from "zod";
import { outputRefSchema } from "./get-output-ref";

export const indexPlaceholderSchema = z
  .object({
    $index: z.union([
      z.object({ input: outputRefSchema }).strict(),
      z.object({ referenceInput: outputRefSchema }).strict(),
      z.object({ withdrawal: z.string() }).strict(),
      z.object({ mint: z.string() }).strict(),
      z.object({ redeemer: z.object({ withdrawal: z.string() }).strict() }).strict(),
    ]),
  })
  .strict()
  .describe(
    "Placeholder replaced by an integer index in the final transaction: position of an input, reference input, withdrawal (by script or key hash), minted policy, or the redeemer of a withdrawal (by script hash) in the redeemers that scripts see.",
  );
export type IndexPlaceholder = z.infer<typeof indexPlaceholderSchema>;

// Index placeholder resolution only walks plain objects and arrays
type NonRecursive =
  | string
  | number
  | bigint
  | boolean
  | symbol
  | null
  | undefined
  | ((...args: never[]) => unknown)
  | ReadonlyMap<unknown, unknown>
  | ReadonlySet<unknown>
  | Uint8Array
  | Date;

export type WithIndexPlaceholders<T> = T extends number
  ? number | IndexPlaceholder
  : T extends NonRecursive
    ? T
    : T extends object
      ? { [Key in keyof T]: WithIndexPlaceholders<T[Key]> }
      : T;

export type WithoutIndexPlaceholders<T> = T extends IndexPlaceholder
  ? number
  : T extends NonRecursive
    ? T
    : T extends object
      ? { [Key in keyof T]: WithoutIndexPlaceholders<T[Key]> }
      : T;
