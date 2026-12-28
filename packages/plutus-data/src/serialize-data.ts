import {
  BigNum,
  ConstrPlutusData,
  BigInt as CslBigInt,
  PlutusData,
  PlutusList,
  PlutusMap,
  PlutusMapValues,
  parsePlutusData,
} from "@ada-anvil/csl";
import { type Network, type NetworkId, castArray, isObject } from "@ada-anvil/utils";
import { type Result, getFailureReason, isErr, isOk, unwrap } from "trynot";
import { findCredentialKeys, isAddressShape, serializeAddress } from "./address";
import { discriminatedDataKey, variantDiscriminant, wrapperKey } from "./constants";
import { defineShape } from "./define-shape";
import { isBool, isOption } from "./guards";
import { type StepCounter, hasReachedStepLimit } from "./step-limit";
import type { Data, PlutusBlueprint } from "./types";

export type SerializeDataOpts = {
  network: Network | NetworkId;
  definitions: PlutusBlueprint["definitions"];
};

export type serializeDataCtx = {
  variant?: string;
};

export type SerializationErrorJson = (
  | { message?: string }
  | { ctx?: string; expected: unknown; received: unknown }
  | { [key: string | number]: SerializationErrorJson }
) & {
  reason?: string;
};

export class SerializationError extends Error {
  private _json: SerializationErrorJson;

  constructor(data: string | SerializationErrorJson, cause?: unknown) {
    super("SerializationError", { cause });

    if (typeof data === "string") {
      this._json = { message: data };
    } else {
      this._json = { ...data };
    }

    if (this.cause) {
      Object.assign(this._json, { reason: getFailureReason(this.cause) });
    }
  }

  get json() {
    return this._json;
  }

  wrap(key: string | number): SerializationError {
    return new SerializationError({
      [key]: this.json,
    });
  }
}

/** Recursively serialize JSON data against a [CIP-0057](https://cips.cardano.org/cip/CIP-0057) compliant data schema */
export function serializeData(
  data: unknown,
  schema: Data,
  opts: SerializeDataOpts,
  ctx: serializeDataCtx = {},
): Result<PlutusData, SerializationError> {
  const steps: StepCounter = { count: 0 };
  const serialized = serializeNode(data, schema, { ...opts, steps }, ctx);

  if (hasReachedStepLimit(steps)) return new SerializationError("Data or schema is too complex");
  return serialized;
}

export function serializeNode(
  data: unknown,
  schema: Data,
  opts: SerializeDataOpts & { steps: StepCounter },
  ctx: serializeDataCtx = {},
): Result<PlutusData, SerializationError> {
  opts.steps.count++;
  if (hasReachedStepLimit(opts.steps)) {
    return new SerializationError("Data or schema is too complex");
  }

  try {
    const shape = defineShape(schema, opts.definitions);
    if (isErr(shape)) {
      return new SerializationError("Invalid shape", shape);
    }

    // Validate condition then continue: can't serialize data if we only know what shape it isn't
    if ("not" in shape && shape.not) {
      const serialized = serializeNode(data, shape.not, opts);
      if (isOk(serialized)) {
        return new SerializationError("data matches shape that it shouldn't");
      }
    }

    // Validate condition then continue: we can't determine which of the shape to serialize the data into
    if ("allOf" in shape && shape.allOf) {
      for (let i = 0; i < shape.allOf.length; i++) {
        const s = shape.allOf[i];
        const serialized = serializeNode(data, s, opts);
        if (isErr(serialized)) {
          return serialized.wrap(`allOf.${i}`);
        }
      }
    }

    if ("dataType" in shape) {
      switch (shape.dataType) {
        case "integer": {
          switch (typeof data) {
            case "string":
            case "number":
            case "bigint": {
              return PlutusData.new_integer(CslBigInt.from_str(String(data)));
            }
            default: {
              return new SerializationError({
                expected: "string | number | bigint",
                received: typeof data,
              });
            }
          }
        }
        case "#string": {
          if (typeof data !== "string") {
            return new SerializationError({
              expected: "string",
              received: typeof data,
            });
          }
          try {
            const buf = Buffer.from(data, "utf8");
            return PlutusData.new_bytes(buf);
          } catch (error) {
            return new SerializationError("Invalid string format. Expected utf8", error);
          }
        }
        case "bytes": {
          if (typeof data !== "string") {
            return new SerializationError({
              expected: "string",
              received: typeof data,
            });
          }
          try {
            const buf = Buffer.from(data, "hex");
            return PlutusData.new_bytes(buf);
          } catch (error) {
            return new SerializationError("Invalid string format. Expected hex", error);
          }
        }
        case "list": {
          if (!Array.isArray(data)) {
            return new SerializationError({
              expected: "array",
              received: typeof data,
            });
          }
          const plutusList = PlutusList.new();
          for (let i = 0; i < data.length; i++) {
            const itemShape = Array.isArray(shape.items) ? shape.items.at(i) : shape.items;
            if (!itemShape) {
              return new SerializationError({
                [i]: "Missing shape definition",
              });
            }
            const item = serializeNode(data[i], itemShape, opts);
            if (isErr(item)) {
              return item.wrap(i);
            }
            plutusList.add(item);
          }
          return PlutusData.new_list(plutusList);
        }
        case "#pair": {
          if (!Array.isArray(data)) {
            return new SerializationError({
              expected: "array",
              received: typeof data,
            });
          }
          if (data.length !== 2) {
            return new SerializationError({
              ctx: "array length",
              expected: 2,
              received: data.length,
            });
          }
          const [leftData, rightData] = data;
          const plutusList = PlutusList.new();
          const left = serializeNode(leftData, shape.left, opts);
          if (isErr(left)) {
            return left.wrap("<left>");
          }
          plutusList.add(left);
          const right = serializeNode(rightData, shape.right, opts);
          if (isErr(right)) {
            return right.wrap("<right>");
          }
          plutusList.add(right);
          return PlutusData.new_list(plutusList);
        }
        case "map": {
          if (!Array.isArray(data)) {
            return new SerializationError({
              expected: "array",
              received: typeof data,
            });
          }
          const plutusMap = PlutusMap.new();
          for (let entryIdx = 0; entryIdx < data.length; entryIdx++) {
            const entry = data[entryIdx];
            if (!Array.isArray(entry)) {
              return new SerializationError({
                [entryIdx]: {
                  expected: "array",
                  received: typeof entry,
                },
              });
            }
            const [key, ...values] = entry;
            const keyData = serializeNode(key, shape.keys, opts);
            if (isErr(keyData)) {
              return keyData.wrap("key").wrap(entryIdx);
            }
            const mapValues = PlutusMapValues.new();
            const valuesArr = castArray(values);
            for (let valueIdx = 0; valueIdx < valuesArr.length; valueIdx++) {
              const value = valuesArr[valueIdx];
              const valueData = serializeNode(value, shape.values, opts);
              if (isErr(valueData)) {
                let baseErr = valueData;
                if (valuesArr.length > 1) {
                  baseErr = baseErr.wrap(valueIdx);
                }
                return baseErr.wrap("value").wrap(entryIdx);
              }
              mapValues.add(valueData);
            }
            plutusMap.insert(keyData, mapValues);
          }
          return PlutusData.new_map(plutusMap);
        }
        case "constructor": {
          // Enums
          if (shape.fields.length === 0 && shape.title) {
            if (data !== shape.title) {
              return new SerializationError({
                expected: shape.title,
                received: data,
              });
            }
            return createConstrData(shape.index);
          }

          // Void
          if (shape.fields.length === 0) {
            if (typeof data !== "undefined" && !(isObject(data) && !Object.keys(data).length)) {
              return new SerializationError({
                expected: "undefined | {}",
                received: typeof data,
              });
            }
            return createConstrData(shape.index);
          }

          // Explode addresses
          if (typeof data === "string" && isAddressShape(shape)) {
            const credentialKeys = findCredentialKeys(shape, opts.definitions);
            if (isErr(credentialKeys)) {
              return new SerializationError("Invalid address shape", credentialKeys);
            }
            const serialized = serializeAddress(data, { credentialKeys, network: opts.network });
            if (isErr(serialized)) {
              return new SerializationError("Invalid address", serialized);
            }
            return serializeNode(serialized, shape, opts, ctx);
          }

          const plutusList = PlutusList.new();
          const firstValueShape = shape.fields[0];
          // Type variants
          if (!firstValueShape.title && shape.fields.length < 2) {
            const firstValueData = serializeNode(data, firstValueShape, opts, ctx);
            if (isErr(firstValueData)) {
              return firstValueData;
            }
            plutusList.add(firstValueData);
          } else if (shape.fields.length > 1 && shape.fields.every((s) => !s.title)) {
            // Tuple
            if (!Array.isArray(data)) {
              return new SerializationError({
                expected: "array",
                received: data === null ? "null" : typeof data,
              });
            }
            for (let i = 0; i < shape.fields.length; i++) {
              const valueShape = shape.fields[i];
              const value = data[i];
              const valueData = serializeNode(value, valueShape, opts);
              if (isErr(valueData)) {
                return valueData.wrap(i);
              }
              plutusList.add(valueData);
            }
          } else {
            if (!isObject(data)) {
              return new SerializationError({
                expected: "object",
                received: data === null ? "null" : typeof data,
              });
            }
            for (let i = 0; i < shape.fields.length; i++) {
              const valueShape = shape.fields[i];
              const key = valueShape.title ?? wrapperKey;
              const value = data[key as keyof typeof data];
              const valueData = serializeNode(value, valueShape, opts);
              if (isErr(valueData)) {
                return valueData.wrap(key);
              }
              plutusList.add(valueData);
            }
          }
          return createConstrData(shape.index, plutusList);
        }
      }
    }

    if (shape.anyOf) {
      if (isOption(shape)) {
        if (typeof data === "undefined" || data === null) {
          return createConstrData(1);
        }
        return serializeNode(data, shape.anyOf[0], opts);
      }

      if (isBool(shape)) {
        if (data === false) {
          return createConstrData(0);
        }
        if (data === true) {
          return createConstrData(1);
        }
        return new SerializationError({
          expected: "boolean",
          received: typeof data,
        });
      }

      const matches: [PlutusData, Data][] = [];
      const errors: [SerializationError, Data][] = [];
      for (const s of shape.anyOf) {
        let serialized: Result<PlutusData, SerializationError>;
        if (
          isObject(data) &&
          variantDiscriminant in data &&
          typeof data[variantDiscriminant] === "string" &&
          discriminatedDataKey in data
        ) {
          serialized = serializeNode(data[discriminatedDataKey], s, opts, {
            variant: data[variantDiscriminant],
          });
        } else {
          serialized = serializeNode(data, s, opts);
        }
        if (isOk(serialized)) {
          matches.push([serialized, s]);
        } else {
          errors.push([serialized, s]);
        }
      }

      if (matches.length === 0) {
        if (errors.length === 1) {
          return errors[0][0];
        }
        return new SerializationError(
          errors.reduce(
            (acc, [e], idx) => {
              acc[idx] = e.json;
              return acc;
            },
            {} as { [key: number]: SerializationErrorJson },
          ),
        );
      }

      if (matches.length === 1) {
        return matches[0][0];
      }

      const enforcedVariant =
        isObject(data) &&
        variantDiscriminant in data &&
        typeof data[variantDiscriminant] === "string"
          ? data[variantDiscriminant]
          : ctx.variant;

      if (enforcedVariant) {
        const enforced = matches.find(([_, s]) => enforcedVariant === s.title);
        if (enforced) {
          return enforced[0];
        }
      }

      return new SerializationError(
        `Data matches more than one variant: ${matches
          .map(([_, s]) => s.title ?? "Unamed variant")
          .join(", ")} \nPlease add a "${variantDiscriminant}" key to enforce the variant.`,
      );
    }

    if (shape.oneOf) {
      let match: PlutusData | undefined = undefined;
      for (const s of shape.oneOf) {
        const serialized = serializeNode(data, s, opts);
        if (isErr(serialized)) continue;
        if (match) {
          return new SerializationError("Data should match exactly one shape");
        }
        match = serialized;
      }
      if (!match) {
        return new SerializationError("Data doesn't match any shape");
      }
      return match;
    }

    if (shape.allOf) {
      return serializeNode(data, shape.allOf[0], opts);
    }

    try {
      if (typeof data === "string") return PlutusData.from_hex(data);
    } catch (_) {}
    return unwrap(parsePlutusData(data));
  } catch (error) {
    return new SerializationError("Unexpected serialization error", error);
  }
}

function createConstrData(idx: number, data = PlutusList.new()) {
  return PlutusData.new_constr_plutus_data(
    ConstrPlutusData.new(BigNum.from_str(String(idx)), data),
  );
}
