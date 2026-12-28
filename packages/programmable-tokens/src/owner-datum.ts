import { serializeData } from "@ada-anvil/plutus-data";
import { type Network, type ParsedCredential, err, getCredentialDatum } from "@ada-anvil/utils";
import { type Result, unwrap } from "trynot";
import { substdDefinitions } from "./substd-definitions";

export type SerializeOwnerDatumInput = {
  owner: ParsedCredential;
  /** CBOR hex, `Void` when absent */
  payoutTag?: string;
};

/** @returns The `OwnerDatum` as CBOR hex, with no `states` */
export function serializeOwnerDatum(
  input: SerializeOwnerDatumInput,
  ctx: { network: Network },
): Result<string> {
  try {
    return unwrap(
      serializeData(
        {
          owner: getCredentialDatum(input.owner),
          payout_tag: input.payoutTag ?? "d87980",
          states: [],
        },
        {
          dataType: "constructor",
          index: 0,
          fields: [
            { title: "owner", $ref: "#/definitions/cardano~1address~1Credential" },
            { title: "payout_tag", $ref: "#/definitions/Data" },
            { title: "states", $ref: "#/definitions/Pairs<aiken~1crypto~1ScriptHash,Data>" },
          ],
        },
        { definitions: substdDefinitions, network: ctx.network },
      ),
    ).to_hex();
  } catch (error) {
    return err(error, "Failed to serialize the owner datum");
  }
}
