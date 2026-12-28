import { type Prettify, type ValidatorPurpose, validatorPurposes } from "@ada-anvil/utils";
import z from "zod";

// Below types were inferred from the [CIP-0057](https://cips.cardano.org/cip/CIP-0057) definition

function nonEmptyArray<T extends z.ZodType>(t: T) {
  return z.tuple([t]).rest(t);
}

export const purposeSchema = z.enum(["spend", "mint", "withdraw", "publish"]);

export type Purpose = z.infer<typeof purposeSchema>;

export const compilerSchema = z.object({
  name: z.string(),
  version: z.string().nullish(),
});
export type Compiler = z.infer<typeof compilerSchema>;

export const preambleSchema = z.object({
  title: z.string(),
  description: z.string().nullish(),
  version: z
    .string()
    .nullish()
    .transform((v) => v ?? "0.0.0"),
  plutusVersion: z.enum(["v1", "v2", "v3"]).nullish(),
  compiler: compilerSchema.nullish(),
  license: z.string().nullish(),
});

export type Preamble = z.infer<typeof preambleSchema>;

function applicator<T extends z.ZodType>(t: T) {
  return z.object({
    allOf: nonEmptyArray(t).nullish(),
    anyOf: nonEmptyArray(t).nullish(),
    oneOf: nonEmptyArray(t).nullish(),
    not: t.nullish(),
  });
}

export type Data = Prettify<
  {
    title?: string | null;
    description?: string | null;
  } & (
    | { $ref: string }
    | { dataType: "#string" }
    | { dataType: "#pair"; left: Data; right: Data }
    | { dataType: "integer" }
    | { dataType: "bytes" }
    | { dataType: "list"; items: Data | Data[] }
    | { dataType: "map"; keys: Data; values: Data }
    | { dataType: "constructor"; index: number; fields: Data[] }
    | {
        allOf?: [Data, ...Data[]] | null;
        anyOf?: [Data, ...Data[]] | null;
        oneOf?: [Data, ...Data[]] | null;
        not?: Data | null;
      }
  )
>;

export const dataSchema: z.ZodType<Data> = z
  .union([
    z.object({ $ref: z.string() }),
    z.object({ dataType: z.literal("#string") }),
    z.object({ dataType: z.literal("integer") }),
    z.object({ dataType: z.literal("bytes") }),
    z.object({
      dataType: z.literal("list"),
      items: z.lazy(() => dataSchema.or(dataSchema.array())),
    }),
    z.object({
      dataType: z.literal("map"),
      keys: z.lazy(() => dataSchema),
      values: z.lazy(() => dataSchema),
    }),
    z.object({
      dataType: z.literal("constructor"),
      index: z.coerce.number(),
      fields: z.lazy(() => dataSchema.array()),
    }),
    z.object({ dataType: z.literal("#string") }),
    z.object({
      dataType: z.literal("#pair"),
      left: z.lazy(() => dataSchema),
      right: z.lazy(() => dataSchema),
    }),
    applicator(z.lazy(() => dataSchema)),
  ])
  .and(
    z.object({
      title: z.string().nullish(),
      description: z.string().nullish(),
    }),
  );

export type BlueprintArgument = {
  title?: string | null;
  description?: string | null;
  purpose?: Purpose | { oneOf: [Purpose, ...Purpose[]] } | null;
  schema: Data;
};

export type BlueprintArgumentShallow = Prettify<
  Omit<BlueprintArgument, "schema"> & {
    schema: unknown;
  }
>;

export const blueprintArgumentSchema: z.ZodType<BlueprintArgument> = z.object({
  title: z.string().nullish(),
  description: z.string().nullish(),
  purpose: z
    .union([
      purposeSchema,
      z.object({
        oneOf: nonEmptyArray(purposeSchema),
      }),
    ])
    .nullish(),
  schema: dataSchema,
});

export type BlueprintParameter = {
  title?: string | null;
  description?: string | null;
  purpose?: Purpose | { oneOf: [Purpose, ...Purpose[]] } | null;
  schema: Data | { oneOf: [BlueprintParameter, ...BlueprintParameter[]] };
};

export const blueprintParameterShallowSchema = z.object({
  title: z.string().describe("Parameter title from the blueprint, or null.").nullish(),
  description: z.string().describe("Parameter description from the blueprint, or null.").nullish(),
  purpose: z
    .union([
      purposeSchema,
      z.object({
        oneOf: z
          .array(purposeSchema)
          .describe("Purposes the parameter applies to; any one of them may be used."),
      }),
    ])
    .describe(
      "Purpose the parameter applies to, or oneOf a list of purposes; null when unrestricted.",
    )
    .nullish(),
  schema: z
    .unknown()
    .describe("CIP-57 data schema of the parameter (may be a $ref into definitions)."),
});

export type BlueprintParameterShallow = z.infer<typeof blueprintParameterShallowSchema>;

export const blueprintParameterSchema: z.ZodType<BlueprintParameter> = z.object({
  title: z.string().nullish(),
  description: z.string().nullish(),
  purpose: z
    .union([
      purposeSchema,
      z.object({
        oneOf: nonEmptyArray(purposeSchema),
      }),
    ])
    .nullish(),
  schema: dataSchema.or(
    z.object({
      oneOf: nonEmptyArray(z.lazy(() => blueprintParameterSchema)),
    }),
  ),
});

export const rawValidatorSchema = z.object({
  // Ex. "vesting.vesting.spend" where "spend" is the validator purpose
  title: z.custom<`${string}.${ValidatorPurpose}`>((v) => {
    return typeof v === "string" && validatorPurposes.some((p) => v.endsWith(`.${p}`));
  }),
  description: z.string().nullish(),
  compiledCode: z.string().nullish(),
  hash: z.string(),
  datum: blueprintArgumentSchema.nullish(),
  redeemer: blueprintArgumentSchema,
  parameters: blueprintParameterSchema.array().nullish(),
});

export const validatorSchema = rawValidatorSchema
  // We extract the validator purpose from the title while parsing and add it to the output
  .transform((v) => {
    const titleParts = v.title.split(".");
    // Type casting is ok here since shape as already been validated through the custom title schema
    const purpose = titleParts.pop() as ValidatorPurpose;
    return {
      ...v,
      title: titleParts.join("."),
      purpose,
    };
  });

export type Validator = z.infer<typeof validatorSchema>;
export type RawValidator = (typeof validatorSchema)["_input"];

export const definitionsSchema = z.record(dataSchema);
export type Definitions = z.infer<typeof definitionsSchema>;

export const plutusBlueprintSchema = z.object({
  preamble: preambleSchema,
  validators: validatorSchema.array(),
  definitions: definitionsSchema,
});

export const rawPlutusBlueprintSchema = z.object({
  preamble: preambleSchema,
  validators: rawValidatorSchema.array(),
  definitions: definitionsSchema,
});

export type PlutusBlueprint = z.infer<typeof plutusBlueprintSchema>;
export type RawBlueprint = (typeof plutusBlueprintSchema)["_input"];
