import { PlutusData } from "@ada-anvil/csl";
import {
  type CredentialDatum,
  type Network,
  type ParsedCredential,
  credentialDatumSchema,
  getCredentialFromDatum,
} from "@ada-anvil/utils";
import { type Result, unwrap } from "trynot";
import { type DatumShape, parseDatum } from "./datum";
import { type RejectionCtx, RejectionError } from "./rejection-error";
import { substdDefinitions } from "./substd-definitions";

const ownerDatumShape: DatumShape<CredentialDatum> = {
  name: "owner datum",
  ref: "#/definitions/cardano~1address~1Credential",
  definitions: substdDefinitions,
  schema: credentialDatumSchema,
};

export type ParseProgrammableUtxoOwnerInput = {
  stakeCredential: ParsedCredential;
  datumHex?: string;
};

/**
 * The datum owner of a script staked UTxO, else the stake credential
 * @returns RejectionError when a script staked UTxO's datum has no owner credential first, unless `ctx.shouldSkipRejectionChecks`
 */
export function parseProgrammableUtxoOwner(
  input: ParseProgrammableUtxoOwnerInput,
  ctx: { network: Network } & RejectionCtx,
): Result<ParsedCredential, RejectionError> {
  // Core rules fails a key staked output whose datum owner is not its stake key.
  if (!input.datumHex || input.stakeCredential.type === "key") return input.stakeCredential;

  let ownerDatum: CredentialDatum;
  try {
    const fields = PlutusData.from_hex(input.datumHex).as_constr_plutus_data()?.data();
    if (!fields?.len()) throw new Error("The datum is not a constructor with fields");
    ownerDatum = unwrap(
      parseDatum({ datumHex: fields.get(0).to_hex(), datumShape: ownerDatumShape }, ctx),
    );
  } catch (error) {
    if (ctx.shouldSkipRejectionChecks) return input.stakeCredential;
    return new RejectionError(
      {
        code: "owner_datum_invalid",
        message: "The datum of a programmable UTxO must have an owner credential as first field",
      },
      { cause: error },
    );
  }

  return getCredentialFromDatum(ownerDatum);
}
