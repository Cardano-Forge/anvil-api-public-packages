import { serializeData } from "@ada-anvil/plutus-data";
import {
  type Network,
  type OutputRef,
  type ParsedCredential,
  credentialDatumSchema,
  err,
  getCredentialDatum,
  getCredentialFromDatum,
  parseOutputRef,
} from "@ada-anvil/utils";
import { blake2b } from "@noble/hashes/blake2.js";
import { bytesToHex } from "@noble/hashes/utils.js";
import { type Result, isErr, unwrap } from "trynot";
import { z } from "zod";
import { type DatumShape, parseDatum, serializeDatum } from "./datum";
import { substdDefinitions } from "./substd-definitions";

const listHeadDatumSchema = z.object({
  list_id: z.string(),
  curator: credentialDatumSchema,
  next: z.string(),
});

const listEntryDatumSchema = z.object({
  list_id: z.string(),
  key: z.string(),
  member: credentialDatumSchema,
  next: z.string(),
  expires_at: z.coerce.number().optional(),
  tags: z.array(z.string()),
});

const listNodeDatumSchema = z.union([listHeadDatumSchema, listEntryDatumSchema]);
type ListNodeDatum = z.infer<typeof listNodeDatumSchema>;

const listNodeDatumShape: DatumShape<ListNodeDatum> = {
  name: "list node datum",
  ref: "#/definitions/types~1ListNode",
  definitions: substdDefinitions,
  schema: listNodeDatumSchema,
};

export type ListHead = {
  listId: string;
  curator: ParsedCredential;
  next: string;
};

export type ListEntry = {
  listId: string;
  key: string;
  member: ParsedCredential;
  next: string;
  /** POSIX ms */
  expiresAt?: number;
  tags: string[];
};

export type ListNode = ListHead | ListEntry;

/** Last node's `next` */
export const listSentinel = "ff".repeat(30);

/** Sorts below every entry key */
export const listHeadKey = "";

export function isListHeadNode(listNode: ListNode): listNode is ListHead {
  return "curator" in listNode;
}

export function isListEntryNode(listNode: ListNode): listNode is ListEntry {
  return "member" in listNode;
}

/** `listHeadKey` for a head */
export function getListNodeKey(listNode: ListNode): string {
  if (isListEntryNode(listNode)) return listNode.key;
  return listHeadKey;
}

/** The list id for a head and the key for an entry */
export function getListNodeAssetName(listNode: ListNode): string {
  if (isListEntryNode(listNode)) return listNode.key;
  return listNode.listId;
}

export function parseListNodeDatum(datumHex: string, ctx: { network: Network }): Result<ListNode> {
  const datum = parseDatum({ datumHex, datumShape: listNodeDatumShape }, ctx);
  if (isErr(datum)) return datum;

  if ("key" in datum) {
    return {
      listId: datum.list_id,
      key: datum.key,
      member: getCredentialFromDatum(datum.member),
      next: datum.next,
      expiresAt: datum.expires_at,
      tags: datum.tags,
    };
  }
  return {
    listId: datum.list_id,
    curator: getCredentialFromDatum(datum.curator),
    next: datum.next,
  };
}

export function serializeListNodeDatum(
  listNode: ListNode,
  ctx: { network: Network },
): Result<string> {
  let json: ListNodeDatum;
  if (isListEntryNode(listNode)) {
    json = {
      list_id: listNode.listId,
      key: listNode.key,
      member: getCredentialDatum(listNode.member),
      next: listNode.next,
      expires_at: listNode.expiresAt,
      tags: listNode.tags,
    };
  } else {
    json = {
      list_id: listNode.listId,
      curator: getCredentialDatum(listNode.curator),
      next: listNode.next,
    };
  }

  return serializeDatum({ json, datumShape: listNodeDatumShape }, ctx);
}

/** blake2b-224 of the CBOR of the seed utxo's output reference */
export function getListId(seedOutputRef: OutputRef, ctx: { network: Network }): Result<string> {
  try {
    const parsedSeedOutputRef = parseOutputRef(seedOutputRef);
    const seedOutputRefCbor = unwrap(
      serializeData(
        { transaction_id: parsedSeedOutputRef.txHash, output_index: parsedSeedOutputRef.index },
        { $ref: "#/definitions/cardano~1transaction~1OutputReference" },
        { definitions: substdDefinitions, network: ctx.network },
      ),
    );
    return bytesToHex(blake2b(seedOutputRefCbor.to_bytes(), { dkLen: 28 }));
  } catch (error) {
    return err(error, "Failed to get the list id");
  }
}

export type GetListEntryKeyInput = {
  listId: string;
  member: ParsedCredential;
};

/** blake2b-224 of list id ++ member credential CBOR */
export function getListEntryKey(
  input: GetListEntryKeyInput,
  ctx: { network: Network },
): Result<string> {
  try {
    const memberCbor = unwrap(
      serializeData(
        getCredentialDatum(input.member),
        { $ref: "#/definitions/cardano~1address~1Credential" },
        { definitions: substdDefinitions, network: ctx.network },
      ),
    );
    return bytesToHex(
      blake2b(Buffer.concat([Buffer.from(input.listId, "hex"), memberCbor.to_bytes()]), {
        dkLen: 28,
      }),
    );
  } catch (error) {
    return err(error, "Failed to get the list entry key");
  }
}
