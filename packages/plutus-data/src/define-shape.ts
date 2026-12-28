import { type Result, isOk } from "trynot";
import type { Data, PlutusBlueprint } from "./types";

export type DefinedShape = Exclude<Data, { $ref: string }>;

/** Recursively lookup referenced schema definitions until the shape is defined */
export function defineShape(
  schema: Data,
  definitions: PlutusBlueprint["definitions"],
): Result<DefinedShape> {
  if (!("$ref" in schema)) {
    return schema;
  }
  const refKey = schema.$ref.replaceAll("~1", "/").replace("#/definitions/", "");
  if (refKey in definitions) {
    return defineShape(definitions[refKey], definitions);
  }

  // Infer missing list item schema from list schema
  // @see https://github.com/aiken-lang/aiken/issues/1086
  // TODO Remove once aiken bug is fixed
  const associativeListKey = `List$${refKey}`;
  if (associativeListKey in definitions) {
    const shape = defineShape(definitions[associativeListKey], definitions);
    if (isOk(shape) && "dataType" in shape && shape.dataType === "map") {
      return {
        dataType: "#pair",
        left: shape.keys,
        right: shape.values,
      };
    }
  }

  return new Error(`Unable to find definition for schema ${refKey}`);
}
