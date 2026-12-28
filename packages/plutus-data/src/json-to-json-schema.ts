import { compare, err } from "@ada-anvil/utils";
import { type Result, isErr, isOk, unwrap } from "trynot";
import type { Data } from "../src";
import { isAddressShape } from "../src/address";
import { discriminatedDataKey, variantDiscriminant, wrapperKey } from "../src/constants";
import { defineShape } from "../src/define-shape";
import { isBool, isOption } from "../src/guards";
import { type PropertyKeyFormat, formatPropertyKey } from "./format-property-key";
import { type StepCounter, hasReachedStepLimit } from "./step-limit";

export type JsonToJsonSchemaOpts = {
  definitions: Record<string, Data>;
  propertyKeyFormat?: PropertyKeyFormat;
  visitingRefKeys: Set<string>;
  recursiveDefinitions: Record<string, Record<string, unknown>>;
  steps: StepCounter;
};

export type JsonToJsonSchemaResult = {
  schema: Record<string, unknown>;
  optional?: boolean;
};

export function jsonToJsonSchema(
  schema: Data,
  opts: JsonToJsonSchemaOpts,
): Result<JsonToJsonSchemaResult> {
  opts.steps.count++;
  if (hasReachedStepLimit(opts.steps)) return new Error("Schema is too complex");

  try {
    if ("$ref" in schema) {
      const refKey = schema.$ref.replaceAll("~1", "/").replace("#/definitions/", "");
      if (refKey in opts.definitions) {
        const isRecursive = opts.visitingRefKeys.has(refKey) || refKey in opts.recursiveDefinitions;
        if (!isRecursive) {
          opts.visitingRefKeys.add(refKey);
          const resolved = jsonToJsonSchema(opts.definitions[refKey], opts);
          opts.visitingRefKeys.delete(refKey);
          if (isErr(resolved) || !(refKey in opts.recursiveDefinitions)) {
            return resolved;
          }
          opts.recursiveDefinitions[refKey] = resolved.schema;
        } else if (!(refKey in opts.recursiveDefinitions)) {
          opts.recursiveDefinitions[refKey] = {};
        }
        const refShape = defineShape(schema, opts.definitions);
        const refPointer = encodeURIComponent(refKey.replaceAll("~", "~0").replaceAll("/", "~1"));
        return {
          schema: { $ref: `#/$defs/${refPointer}` },
          optional: isOk(refShape) && isOption(refShape),
        };
      }
    }

    const shape = defineShape(schema, opts.definitions);
    if (isErr(shape)) {
      return shape;
    }

    if ("dataType" in shape) {
      switch (shape.dataType) {
        case "integer": {
          return {
            schema: {
              type: "number",
            },
          };
        }
        case "#string": {
          return {
            schema: {
              type: "string",
            },
          };
        }
        case "bytes": {
          return {
            schema: {
              type: "string",
            },
          };
        }
        case "list": {
          const schema = { type: "array" };
          if (Array.isArray(shape.items)) {
            Object.assign(schema, {
              items: shape.items.map((i) => unwrap(jsonToJsonSchema(i, opts)).schema),
              minItems: shape.items.length,
              maxItems: shape.items.length,
            });
          } else {
            Object.assign(schema, { items: unwrap(jsonToJsonSchema(shape.items, opts)).schema });
          }
          return { schema };
        }
        case "#pair": {
          return {
            schema: {
              type: "array",
              items: [
                unwrap(jsonToJsonSchema(shape.left, opts)).schema,
                unwrap(jsonToJsonSchema(shape.right, opts)).schema,
              ],
              minItems: 2,
              maxItems: 2,
            },
          };
        }
        case "map": {
          const keysSchema = unwrap(jsonToJsonSchema(shape.keys, opts)).schema;
          const valuesSchema = unwrap(jsonToJsonSchema(shape.values, opts)).schema;
          return {
            schema: {
              type: "array",
              items: {
                type: "array",
                items: [keysSchema, valuesSchema],
                additionalItems: valuesSchema,
                minItems: 2,
              },
            },
          };
        }
        case "constructor": {
          // Enum
          if (shape.fields.length === 0 && shape.title) {
            return {
              schema: {
                type: "string",
                enum: [shape.title],
              },
            };
          }

          // Void
          if (shape.fields.length === 0) {
            return { schema: { type: "null" }, optional: true };
          }

          // Don't wrap value into an object if it's the only field and if it has no name
          const firstField = shape.fields[0];
          if (shape.fields.length === 1 && !firstField.title) {
            return {
              schema: unwrap(jsonToJsonSchema(firstField, opts)).schema,
            };
          }

          if (shape.fields.length > 1 && shape.fields.every((s) => !s.title)) {
            // Tuple
            const schema = { type: "array" };
            Object.assign(schema, {
              items: shape.fields.map((i) => unwrap(jsonToJsonSchema(i, opts)).schema),
              minItems: shape.fields.length,
              maxItems: shape.fields.length,
            });
            return { schema };
          }

          const schema = {
            type: "object",
            additionalProperties: false,
            required: [] as string[],
            properties: {} as Record<string, unknown>,
          };

          for (const fieldShape of shape.fields) {
            const key = formatPropertyKey(fieldShape.title ?? wrapperKey, opts.propertyKeyFormat);
            const s = unwrap(jsonToJsonSchema(fieldShape, opts));
            if (!s.schema) {
              continue;
            }
            schema.properties[key] = s.schema;
            if (!s.optional) {
              schema.required.push(key);
            }
          }

          if (isAddressShape(shape)) {
            return {
              schema: {
                anyOf: [{ type: "string", description: "Bech 32 encoded address" }, schema],
              },
            };
          }

          return { schema };
        }
      }
    }

    if (shape.anyOf) {
      if (isOption(shape)) {
        return {
          schema: unwrap(jsonToJsonSchema(shape.anyOf[0], opts)).schema,
          optional: true,
        };
      }

      if (isBool(shape)) {
        return {
          schema: {
            type: "boolean",
          },
        };
      }

      const shapes: {
        shape: Data;
        schema: Record<string, unknown>;
        variants?: Set<string>;
      }[] = [];

      outerLoop: for (let currShapeIdx = 0; currShapeIdx < shape.anyOf.length; currShapeIdx++) {
        const currShape = shape.anyOf[currShapeIdx];
        const { schema } = unwrap(jsonToJsonSchema(currShape, opts));
        // Loop over shapes that were previously inserted
        for (let otherShapeIdx = 0; otherShapeIdx < shapes.length; otherShapeIdx++) {
          const otherShape = shapes[otherShapeIdx];
          // If an equal shape already exists, it means the user
          // will have to pass a type variant to discriminate the types
          if (compare(schema, otherShape.schema)) {
            if (!otherShape.variants) {
              otherShape.variants = new Set([otherShape.shape.title ?? wrapperKey]);
            }
            otherShape.variants.add(currShape.title ?? wrapperKey);
            // Skip to next shape
            continue outerLoop;
          }
        }
        // If no other matching shape was found, add shape normally
        shapes.push({ shape: currShape, schema });
      }

      const anyOf = shapes.map((s) => {
        if (!s.variants) {
          return s.schema;
        }
        return {
          type: "object",
          additionalProperties: false,
          required: [variantDiscriminant, discriminatedDataKey] as string[],
          properties: {
            [variantDiscriminant]: {
              type: "string",
              enum: Array.from(s.variants.values()),
            },
            [discriminatedDataKey]: s.schema,
          } as Record<string, unknown>,
        };
      });

      return { schema: anyOf.length === 1 ? anyOf[0] : { anyOf } };
    }

    if (shape.allOf) {
      const allOf = shape.allOf.map((s) => unwrap(jsonToJsonSchema(s, opts)));
      if (allOf.length === 1) {
        return allOf[0];
      }
      return { schema: { allOf: allOf.map((a) => a.schema) } };
    }

    if (shape.oneOf) {
      const oneOf = shape.oneOf.map((s) => unwrap(jsonToJsonSchema(s, opts)));
      if (oneOf.length === 1) {
        return oneOf[0];
      }
      return { schema: { oneOf: oneOf.map((a) => a.schema) } };
    }

    return { schema: {} };
  } catch (error) {
    return err(error);
  }
}
