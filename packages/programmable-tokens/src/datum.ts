import { PlutusData } from "@ada-anvil/csl";
import { type Definitions, parseData, serializeData } from "@ada-anvil/plutus-data";
import { type Network, err } from "@ada-anvil/utils";
import { type Result, unwrap } from "trynot";
import type { z } from "zod";

export type DatumShape<Json> = {
  name: string;
  ref: string;
  definitions: Definitions;
  schema: z.ZodType<Json, z.ZodTypeDef, unknown>;
};

export type ParseDatumInput<Json> = {
  datumHex: string;
  datumShape: DatumShape<Json>;
};

export function parseDatum<Json>(
  input: ParseDatumInput<Json>,
  ctx: { network: Network },
): Result<Json> {
  try {
    const json = unwrap(
      parseData(
        PlutusData.from_hex(input.datumHex),
        { $ref: input.datumShape.ref },
        { definitions: input.datumShape.definitions, network: ctx.network },
      ),
    );
    return input.datumShape.schema.parse(json);
  } catch (error) {
    return err(error, `Failed to parse the ${input.datumShape.name}`);
  }
}

export type SerializeDatumInput<Json> = {
  json: Json;
  datumShape: DatumShape<Json>;
};

export function serializeDatum<Json>(
  input: SerializeDatumInput<Json>,
  ctx: { network: Network },
): Result<string> {
  try {
    const datum = unwrap(
      serializeData(
        input.json,
        { $ref: input.datumShape.ref },
        { definitions: input.datumShape.definitions, network: ctx.network },
      ),
    );
    return datum.to_hex();
  } catch (error) {
    return err(error, `Failed to serialize the ${input.datumShape.name}`);
  }
}
