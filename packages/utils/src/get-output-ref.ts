import { z } from "zod";

export type OutputRef = `${string}#${number}`;

export const outputRefSchema = z.object({
  txHash: z
    .string()
    .toLowerCase()
    .regex(/^[0-9a-f]{64}$/, "Must be a 64 character hex transaction hash")
    .describe("Transaction hash, 64 hex characters; uppercase is accepted and lowercased."),
  index: z.coerce.number().int().nonnegative().describe("Output index within the transaction."),
});

export type ParsedOutputRef = {
  txHash: string;
  index: number;
};

/** @returns The hashtag separated tx hash index string */
export function getOutputRef(txHash: string, index: number): OutputRef;
export function getOutputRef(input: ParsedOutputRef): OutputRef;
export function getOutputRef(
  txHashOrInput: string | { txHash: string; index: number },
  index?: number,
): OutputRef {
  if (typeof txHashOrInput === "string") {
    if (index === undefined) throw new Error("index is required when txHash is a string");
    return `${txHashOrInput}#${index}`;
  }
  return `${txHashOrInput.txHash}#${txHashOrInput.index}`;
}

export function parseOutputRef(outputRef: OutputRef): ParsedOutputRef;
export function parseOutputRef(outputRef: string): ParsedOutputRef | undefined;
export function parseOutputRef(outputRef: string): ParsedOutputRef | undefined {
  if (!isOutputRef(outputRef)) {
    return undefined;
  }
  const [txHash, index] = outputRef.split("#");
  return { txHash, index: Number(index) };
}

export function isOutputRef(obj: unknown): obj is OutputRef {
  if (typeof obj !== "string") {
    return false;
  }
  const [txHash, outputIdxStr] = obj.split("#");
  return txHash.length > 0 && !Number.isNaN(Number(outputIdxStr));
}
