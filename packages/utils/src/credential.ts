import { z } from "zod";

export const credentialTypes = ["key", "script"] as const;
export type CredentialType = (typeof credentialTypes)[number];

export const parsedCredentialSchema = z.object({
  type: z
    .enum(credentialTypes)
    .describe(
      "key for an Ed25519 key hash, script for a script hash (Plutus validator or native script).",
    ),
  hash: z.string().describe("The 28-byte credential hash (56-char hex)."),
});
export type ParsedCredential = z.infer<typeof parsedCredentialSchema>;

export const credentialDatumTypes = ["VerificationKey", "Script"] as const;
export type CredentialDatumType = (typeof credentialDatumTypes)[number];

export const credentialDatumSchema = z.object({
  __variant: z.enum(credentialDatumTypes),
  __data: z
    .string()
    .toLowerCase()
    .regex(/^[0-9a-f]{56}$/, "Expected 28 bytes as hex"),
});
export type CredentialDatum = z.infer<typeof credentialDatumSchema>;

export type PrefixedCredential<Prefix extends string> = {
  [Key in `${Prefix}Type`]: CredentialDatumType;
} & {
  [Key in `${Prefix}Hash`]: string;
};

/** Ledger order: script credentials before key credentials, then by hash. Hashes are lowercase hex */
export function compareCredentials(left: ParsedCredential, right: ParsedCredential): number {
  if (left.type !== right.type) {
    if (left.type === "script") return -1;
    return 1;
  }
  if (left.hash < right.hash) return -1;
  if (left.hash > right.hash) return 1;
  return 0;
}

export function isSameCredential(left: ParsedCredential, right: ParsedCredential): boolean {
  return left.type === right.type && left.hash === right.hash;
}

export function getCredentialFromDatum(datum: CredentialDatum): ParsedCredential;
export function getCredentialFromDatum(datum?: CredentialDatum): ParsedCredential | undefined;
export function getCredentialFromDatum(datum?: CredentialDatum): ParsedCredential | undefined {
  if (!datum) return undefined;
  return { type: datum.__variant === "Script" ? "script" : "key", hash: datum.__data };
}

export function getCredentialDatum(credential: ParsedCredential): CredentialDatum;
export function getCredentialDatum(credential?: ParsedCredential): CredentialDatum | undefined;
export function getCredentialDatum(credential?: ParsedCredential): CredentialDatum | undefined {
  if (!credential) return undefined;
  return {
    __variant: credential.type === "script" ? "Script" : "VerificationKey",
    __data: credential.hash,
  };
}

export function getCredentialFromPrefixed<Prefix extends string>(
  prefixed: NoInfer<PrefixedCredential<Prefix>>,
  prefix: Prefix,
): ParsedCredential {
  const prefixedType: { [Key in `${Prefix}Type`]: CredentialDatumType } = prefixed;
  const prefixedHash: { [Key in `${Prefix}Hash`]: string } = prefixed;
  return {
    type: prefixedType[`${prefix}Type` as const] === "Script" ? "script" : "key",
    hash: prefixedHash[`${prefix}Hash` as const],
  };
}
