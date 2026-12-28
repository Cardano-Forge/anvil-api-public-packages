import { type IndexGetter, resolveIndexPlaceholders } from "@ada-anvil/csl";
import { type Definitions, serializeData } from "@ada-anvil/plutus-data";
import { type Network, type WithIndexPlaceholders, err } from "@ada-anvil/utils";
import { type Result, unwrap } from "trynot";

export type RedeemerShape = {
  schema: { $ref: string };
  definitions: Definitions;
};

/** `value` is the blueprint JSON of the redeemer, in snake_case */
export type Redeemer = {
  value: WithIndexPlaceholders<unknown>;
  shape: RedeemerShape;
};

/** @returns The redeemer as CBOR hex */
export function serializeRedeemer(
  redeemer: Redeemer,
  ctx: { getIndex: IndexGetter; network: Network },
): Result<string> {
  try {
    const value = unwrap(
      resolveIndexPlaceholders({ value: redeemer.value, getIndex: ctx.getIndex }),
    );
    return unwrap(
      serializeData(value, redeemer.shape.schema, {
        definitions: redeemer.shape.definitions,
        network: ctx.network,
      }),
    ).to_hex();
  } catch (error) {
    return err(error, "Failed to serialize the redeemer");
  }
}
