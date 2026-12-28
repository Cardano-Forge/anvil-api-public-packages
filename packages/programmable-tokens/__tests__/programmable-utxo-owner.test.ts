import { type Data, serializeData } from "@ada-anvil/plutus-data";
import { type Network, type ParsedCredential, getCredentialDatum } from "@ada-anvil/utils";
import { describe, expect, it } from "vitest";
import { parseProgrammableUtxoOwner } from "../src/programmable-utxo-owner";
import { RejectionError } from "../src/rejection-error";
import { substdDefinitions } from "../src/substd-definitions";

const network: Network = "preprod";
const credentialRef = "#/definitions/cardano~1address~1Credential";
const policyId = "aa".repeat(28);
const keyStake: ParsedCredential = { type: "key", hash: "a1".repeat(28) };
const scriptStake: ParsedCredential = { type: "script", hash: "5a".repeat(28) };
const seller: ParsedCredential = { type: "key", hash: "b1".repeat(28) };

function serializeDatumHex(value: unknown, shape: Data): string {
  const datum = serializeData(value, shape, { definitions: substdDefinitions, network });
  if (datum instanceof Error) throw datum;
  return datum.to_hex();
}

const bytesDatumHex = serializeDatumHex(
  { owner: "00" },
  { dataType: "constructor", index: 0, fields: [{ title: "owner", dataType: "bytes" }] },
);

function buildOwnerDatumHex(input: { owner: ParsedCredential; statePolicyIds?: string[] }) {
  const states: [string, string][] = [];
  for (const statePolicyId of input.statePolicyIds ?? []) {
    states.push([statePolicyId, "01"]);
  }
  return serializeDatumHex(
    { owner: getCredentialDatum(input.owner), states },
    {
      dataType: "constructor",
      index: 0,
      fields: [
        { title: "owner", $ref: credentialRef },
        {
          title: "states",
          dataType: "map",
          keys: { dataType: "bytes" },
          values: { dataType: "bytes" },
        },
      ],
    },
  );
}

function getRejectionCode(result: unknown) {
  if (result instanceof RejectionError) return result.code;
  return undefined;
}

describe("parseProgrammableUtxoOwner", () => {
  it("should use the stake key of a key staked input whatever its datum", () => {
    const owner = parseProgrammableUtxoOwner(
      { stakeCredential: keyStake, datumHex: bytesDatumHex },
      { network },
    );
    expect(owner).toEqual(keyStake);
  });

  it("should use the script of a script staked input without datum", () => {
    const owner = parseProgrammableUtxoOwner({ stakeCredential: scriptStake }, { network });
    expect(owner).toEqual(scriptStake);
  });

  it("should use the first field of a custodian datum", () => {
    const datumHex = serializeDatumHex(
      { owner: getCredentialDatum(seller) },
      { dataType: "constructor", index: 3, fields: [{ title: "owner", $ref: credentialRef }] },
    );
    const owner = parseProgrammableUtxoOwner(
      { stakeCredential: scriptStake, datumHex },
      { network },
    );
    expect(owner).toEqual(seller);
  });

  it("should refuse a custodian datum without owner credential", () => {
    const code = getRejectionCode(
      parseProgrammableUtxoOwner(
        { stakeCredential: scriptStake, datumHex: bytesDatumHex },
        { network },
      ),
    );
    expect(code).toBe("owner_datum_invalid");
  });

  it("should accept the owner datum of a key staked output's own key", () => {
    const owner = parseProgrammableUtxoOwner(
      { stakeCredential: keyStake, datumHex: buildOwnerDatumHex({ owner: keyStake }) },
      { network },
    );
    expect(owner).toEqual(keyStake);
  });

  it("should accept a state of a core rules policy for an owner a custodian records", () => {
    const owner = parseProgrammableUtxoOwner(
      {
        stakeCredential: scriptStake,
        datumHex: buildOwnerDatumHex({ owner: seller, statePolicyIds: [policyId] }),
      },
      { network },
    );
    expect(owner).toEqual(seller);
  });
});
