import { unwrap } from "trynot";
import { type PropertyKeyFormat, formatPropertyKey } from "./format-property-key";
import { jsonToJsonSchema } from "./json-to-json-schema";
import type { StepCounter } from "./step-limit";
import type { PlutusBlueprint } from "./types";

export function blueprintToJsonSchema(
  blueprint: PlutusBlueprint,
  opts: { propertyKeyFormat?: PropertyKeyFormat } = {},
) {
  const schema = {
    $schema: "https://json-schema.org/draft/2019-09/schema",
    title: blueprint.preamble.title,
    description: blueprint.preamble.description,
    type: "object",
    additionalProperties: false,
    required: [] as string[],
    properties: {} as Record<
      string,
      {
        type: "object";
        additionalProperties: false;
        description?: string;
        required: string[];
        properties: Record<string, unknown>;
      }
    >,
  };
  const visitingRefKeys = new Set<string>();
  const recursiveDefinitions: Record<string, Record<string, unknown>> = {};
  const steps: StepCounter = { count: 0 };
  for (const validator of blueprint.validators) {
    const title = validator.title.split(".").at(-1);
    if (!title) {
      continue;
    }
    const validatorKey = formatPropertyKey(title, opts.propertyKeyFormat);
    if (!(validatorKey in schema.properties)) {
      schema.properties[validatorKey] = {
        type: "object",
        description: validator.description ?? undefined,
        additionalProperties: false,
        required: [],
        properties: {} as Record<string, unknown>,
      };
      schema.required.push(validatorKey);
    }
    const handlerKey = formatPropertyKey(validator.purpose, opts.propertyKeyFormat);

    const handlerSchema = {
      type: "object",
      additionalProperties: false,
      required: [] as string[],
      properties: {} as Record<string, unknown>,
    };

    const redeemerSchema = unwrap(
      jsonToJsonSchema(validator.redeemer.schema, {
        definitions: blueprint.definitions,
        propertyKeyFormat: opts.propertyKeyFormat,
        visitingRefKeys,
        recursiveDefinitions,
        steps,
      }),
    );
    handlerSchema.required.push("redeemer");
    handlerSchema.properties.redeemer = {
      title: validator.redeemer.title,
      description: validator.redeemer.description,
      ...redeemerSchema.schema,
    };

    if (validator.datum?.schema) {
      const datumSchema = unwrap(
        jsonToJsonSchema(validator.datum.schema, {
          definitions: blueprint.definitions,
          propertyKeyFormat: opts.propertyKeyFormat,
          visitingRefKeys,
          recursiveDefinitions,
          steps,
        }),
      );
      handlerSchema.required.push("datum");
      handlerSchema.properties.datum = {
        title: validator.datum.title,
        description: validator.datum.description,
        ...datumSchema.schema,
      };
    }

    if (validator.parameters?.length) {
      handlerSchema.required.push("parameters");
      handlerSchema.properties.parameters = {
        type: "array",
        items: validator.parameters.map((param) => {
          const paramSchema = unwrap(
            jsonToJsonSchema(param.schema, {
              definitions: blueprint.definitions,
              propertyKeyFormat: opts.propertyKeyFormat,
              visitingRefKeys,
              recursiveDefinitions,
              steps,
            }),
          );
          return {
            title: param.title,
            description: param.description,
            ...paramSchema.schema,
          };
        }),
      };
    }

    schema.properties[validatorKey].properties[handlerKey] = handlerSchema;
    schema.properties[validatorKey].required.push(handlerKey);
  }
  const schemaWithDefinitions: typeof schema & { $defs?: typeof recursiveDefinitions } = schema;
  if (Object.keys(recursiveDefinitions).length > 0) {
    schemaWithDefinitions.$defs = recursiveDefinitions;
  }
  return schemaWithDefinitions;
}
