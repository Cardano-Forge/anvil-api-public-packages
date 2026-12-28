import { chunk } from "./chunk";
import { entries } from "./entries";

export const MAX_METADATA_STRING_LENGTH = 64;

export type SerializeMetadataOpts = {
  convertAllStringsToArrays?: boolean;
};

export type SerializedMetadata<T> = T extends Record<string, unknown>
  ? {
      [TKey in keyof T]: T[TKey] extends string | undefined | null
        ? T[TKey] | string[]
        : T[TKey] extends Record<string, unknown> | undefined | null
          ? SerializedMetadata<T[TKey]>
          : T[TKey];
    }
  : T;

/**
 * Serializes metadata by chunking long strings and recursively serializing nested objects.
 *
 * @param {Object} metadata - The metadata object to serialize.
 * @param {object} [opts] - Additional options for serialization.
 * @param {boolean} [opts.convertAllStringsToArrays] - If true, all strings will be converted to arrays of chunks.
 * @returns {SerializedMetadata<T>} - The serialized metadata object.
 */
export function serializeMetadata<T = unknown>(
  metadata: T,
  opts: SerializeMetadataOpts = {},
): SerializedMetadata<T> {
  if (typeof metadata !== "object" || metadata === null || Array.isArray(metadata)) {
    return metadata as SerializedMetadata<T>;
  }

  const serialized = {} as SerializedMetadata<T>;

  for (const [key, val] of entries(metadata)) {
    if (
      typeof val === "string" &&
      (val.length > MAX_METADATA_STRING_LENGTH || opts.convertAllStringsToArrays)
    ) {
      // biome-ignore lint/suspicious/noExplicitAny:
      serialized[key] = chunk(val, MAX_METADATA_STRING_LENGTH) as any;
    } else if (typeof metadata === "object" && metadata !== null && !Array.isArray(metadata)) {
      // biome-ignore lint/suspicious/noExplicitAny:
      serialized[key] = serializeMetadata(metadata[key], opts) as any;
    } else {
      // biome-ignore lint/suspicious/noExplicitAny:
      serialized[key] = metadata[key] as any;
    }
  }

  return serialized;
}
