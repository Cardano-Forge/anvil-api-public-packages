import { BaseAddress, EnterpriseAddress, type PlutusData, PlutusDataKind } from "@ada-anvil/csl";
import { type Network, type NetworkId, err, getNetworkId, isObject } from "@ada-anvil/utils";
import { assert, type Result, isErr, isOk, unwrap } from "trynot";
import {
  findCredentialKeys,
  isAddress,
  isAddressShape,
  parseSerializedCredential,
} from "./address";
import { discriminatedDataKey, variantDiscriminant, wrapperKey } from "./constants";
import { defineShape } from "./define-shape";
import { isBool, isOption } from "./guards";
import { serializeNode } from "./serialize-data";
import { type StepCounter, hasReachedStepLimit } from "./step-limit";
import type { Data, PlutusBlueprint } from "./types";

export type ParseDataOpts = {
  network: Network | NetworkId;
  definitions: PlutusBlueprint["definitions"];
  addressFormat?: "bech32" | "raw";
};

/** Recursively parse plutus data against a [CIP-0057](https://cips.cardano.org/cip/CIP-0057) compliant data schema */
export function parseData(data: PlutusData, schema: Data, opts: ParseDataOpts): Result<unknown> {
  const steps: StepCounter = { count: 0 };
  const parsed = parseNode(data, schema, { ...opts, steps });

  if (hasReachedStepLimit(steps)) return new Error("Data or schema is too complex");
  return parsed;
}

function parseNode(
  data: PlutusData,
  schema: Data,
  opts: ParseDataOpts & { steps: StepCounter },
): Result<unknown> {
  opts.steps.count++;
  if (hasReachedStepLimit(opts.steps)) return new Error("Data or schema is too complex");

  try {
    const shape = defineShape(schema, opts.definitions);
    if (isErr(shape)) {
      return shape;
    }

    // Validate condition then continue: can't parse data if we only know what shape it isn't
    if ("not" in shape && shape.not) {
      const parsed = parseNode(data, shape.not, opts);
      assert(isErr(parsed));
    }

    if ("dataType" in shape) {
      switch (shape.dataType) {
        case "integer": {
          assert(data.kind() === PlutusDataKind.Integer);
          const integer = data.as_integer();
          assert(typeof integer !== "undefined");
          return integer.to_js_value();
        }
        case "#string": {
          assert(data.kind() === PlutusDataKind.Bytes);
          const bytes = data.as_bytes();
          assert(typeof bytes !== "undefined");
          return Buffer.from(bytes).toString("utf8");
        }
        case "bytes": {
          assert(data.kind() === PlutusDataKind.Bytes);
          const bytes = data.as_bytes();
          assert(typeof bytes !== "undefined");
          return Buffer.from(bytes).toString("hex");
        }
        case "list": {
          assert(data.kind() === PlutusDataKind.List);
          const list = data.as_list();
          assert(typeof list !== "undefined");
          const res = [];
          for (let i = 0; i < list.len(); i++) {
            const itemShape = Array.isArray(shape.items) ? shape.items.at(i) : shape.items;
            assert(typeof itemShape !== "undefined");
            const item = parseNode(list.get(i), itemShape, opts);
            assert(isOk(item));
            res.push(item);
          }
          return res;
        }
        case "#pair": {
          assert(data.kind() === PlutusDataKind.List);
          const list = data.as_list();
          assert(typeof list !== "undefined");
          assert(list.len() === 2);
          const left = parseNode(list.get(0), shape.left, opts);
          assert(isOk(left));
          const right = parseNode(list.get(1), shape.right, opts);
          assert(isOk(right));
          return [left, right];
        }
        case "map": {
          assert(data.kind() === PlutusDataKind.Map);
          const map = data.as_map();
          assert(typeof map !== "undefined");
          const mapKeys = map.keys();
          const res: unknown[][] = [];
          for (let keyIdx = 0; keyIdx < mapKeys.len(); keyIdx++) {
            const keyData = mapKeys.get(keyIdx);
            const key = parseNode(keyData, shape.keys, opts);
            assert(isOk(key));
            const valuesData = map.get(keyData);
            assert(typeof valuesData !== "undefined");
            // There can be multiple values for a single key because
            // duplicate keys are supported in maps
            const values = [key];
            for (let valueIdx = 0; valueIdx < valuesData.len(); valueIdx++) {
              const valueData = valuesData.get(valueIdx);
              assert(typeof valueData !== "undefined");
              const value = parseNode(valueData, shape.values, opts);
              assert(isOk(value));
              values.push(value);
            }
            res.push(values);
          }
          return res;
        }
        case "constructor": {
          const { constr, idx } = unwrap(parseConstructorData(data));
          assert(idx === shape.index);
          const constrData = constr.data();

          // When shape.title is defined -> enum
          // Otherwise -> Void / Unit (return undefined)
          if (shape.fields.length === 0) {
            assert(constrData.len() === 0);
            return shape.title;
          }

          if (shape.fields.length > 1 && shape.fields.every((s) => !s.title)) {
            // Tuple
            const arr: unknown[] = [];
            for (let i = 0; i < shape.fields.length; i++) {
              const valueData = constrData.get(i);
              assert(typeof valueData !== "undefined");
              const valueShape = shape.fields[i];
              const value = parseNode(valueData, valueShape, opts);
              assert(isOk(value));
              arr.push(value);
            }
            return arr;
          }

          const res: Record<string, unknown> = {};
          for (let i = 0; i < shape.fields.length; i++) {
            const valueData = constrData.get(i);
            assert(typeof valueData !== "undefined");
            const valueShape = shape.fields[i];
            const value = parseNode(valueData, valueShape, opts);
            assert(isOk(value));
            // Don't wrap value into an object if it's the only field and if it has no name
            if (!valueShape.title && shape.fields.length === 1) {
              return value;
            }
            res[valueShape.title ?? wrapperKey] = value;
          }

          if (opts.addressFormat !== "raw" && isAddressShape(shape) && isAddress(res)) {
            const credentialKeys = unwrap(findCredentialKeys(shape, opts.definitions));
            const payment = parseSerializedCredential(res.payment_credential, credentialKeys);
            const stake = parseSerializedCredential(res.stake_credential, credentialKeys);
            const addr = stake
              ? BaseAddress.new(getNetworkId(opts.network), payment, stake)
              : EnterpriseAddress.new(getNetworkId(opts.network), payment);
            return addr.to_address().to_bech32();
          }

          return res;
        }
      }
    }

    if (shape.anyOf) {
      if (isOption(shape)) {
        const { idx, constr } = unwrap(parseConstructorData(data));
        if (idx === 1) {
          assert(constr.data().len() === 0);
          return undefined;
        }
        return parseNode(data, shape.anyOf[0], opts);
      }

      if (isBool(shape)) {
        const { idx, constr } = unwrap(parseConstructorData(data));
        assert(constr.data().len() === 0);
        return idx === 1;
      }

      let match: { data: unknown; shape: Data } | undefined = undefined;
      for (const s of shape.anyOf) {
        const parsed = parseNode(data, s, opts);
        if (isOk(parsed)) {
          match = { data: parsed, shape: s };
        }
      }

      if (!match) {
        throw new Error("Data didn't match any of the options");
      }

      // If data can be serialized into multiple shapes,
      // add a variant discriminant
      let serializeMatchCount = 0;
      for (const s of shape.anyOf) {
        const serialized = serializeNode(match.data, s, opts, { variant: s.title ?? undefined });
        if (isOk(serialized)) {
          if (serializeMatchCount > 0) {
            if (isObject(match.data)) {
              return {
                ...match.data,
                [variantDiscriminant]: match.shape.title,
              };
            }
            return {
              [discriminatedDataKey]: match.data,
              [variantDiscriminant]: match.shape.title,
            };
          }
          serializeMatchCount++;
        }
      }

      return match.data;
    }

    if (shape.allOf) {
      const parsed = parseNode(data, shape.allOf[0], opts);
      assert(isOk(parsed));
      for (let i = 1; i < shape.allOf.length; i++) {
        assert(isOk(parseNode(data, shape.allOf[i], opts)));
      }
      return parsed;
    }

    if (shape.oneOf) {
      let res: { matched: boolean; data: unknown } = { matched: false, data: undefined };
      for (const s of shape.oneOf) {
        const parsed = parseNode(data, s, opts);
        if (res.matched) {
          assert(isErr(parsed));
        } else if (isOk(parsed)) {
          res = { matched: true, data: parsed };
        }
      }
      assert(res.matched);
      return res.data;
    }

    // If no data type, return raw hex string
    return data.to_hex();
  } catch (error) {
    return err(error, "Unable to parse data");
  }
}

function parseConstructorData(data: PlutusData) {
  try {
    assert(data.kind() === PlutusDataKind.ConstrPlutusData);
    const constr = data.as_constr_plutus_data();
    assert(typeof constr !== "undefined");
    const idx = Number(constr.alternative().to_js_value());
    return { constr, idx };
  } catch (error) {
    return err(error, "Unable to parse constructor data");
  }
}
