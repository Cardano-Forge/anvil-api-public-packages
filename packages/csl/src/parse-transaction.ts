import {
  type KeyOfUnion,
  type Network,
  camelCaseKeys,
  nullAsUndefined,
  parsedCredentialSchema,
  parsedPlutusScriptSchema,
  parsedSimpleScriptSchema,
  pascalToCamelCase,
  redeemerTagToValidatorPurpose,
  slotToBeginUnixTime,
  validatorPurposes,
} from "@ada-anvil/utils";
import * as CSL from "@emurgo/cardano-serialization-lib-nodejs-gc";
import { hash_plutus_data } from "@emurgo/cardano-serialization-lib-nodejs-gc";
import { assert, unwrap } from "trynot";
import z from "zod";
import { getCredentialFromCsl } from "./build-address";
import { cslListToArr } from "./csl-list";
import { fromValue } from "./from-value";
import { getAddressCredentials } from "./get-address-credentials";
import { parseMetadata } from "./parse-metadata";
import { parseOutputRef } from "./parse-output-ref";
import { parseScriptRef } from "./parse-script-ref";

const plutusDataSchema = z.object({
  hash: z.string().describe("Blake2b-256 hash of the datum (64-char hex)."),
  hex: z.string().describe("Datum as PlutusData CBOR hex."),
  json: z
    .object({
      value: z
        .unknown()
        .describe("Decoded datum in the CIP-57 JSON representation, keys camel-cased."),
      blueprintTitle: z.string().describe("Title of the blueprint whose schema decoded the value."),
      blueprintVersion: z.string().describe("Version of that blueprint."),
    })
    .describe("Decoded value; present only when an uploaded blueprint matches the script.")
    .optional(),
});

const parsedSimpleScriptNoCborSchema = parsedSimpleScriptSchema.omit({ cbor: true });
const parsedPlutusScriptNoCborSchema = parsedPlutusScriptSchema.omit({ cbor: true });
const parsedScriptNoCborSchema = z.discriminatedUnion("type", [
  parsedPlutusScriptNoCborSchema,
  parsedSimpleScriptNoCborSchema,
]);

export const parsedAuxiliaryDataSchema = z.object({
  metadata: z
    .any()
    .describe(
      "Metadata decoded to JSON, keyed by label: maps to objects, lists to arrays, ints and labels to decimal strings, bytes to hex strings.",
    )
    .optional(),
  simpleScripts: z
    .array(parsedSimpleScriptNoCborSchema)
    .describe("Native scripts in the auxiliary data (CBOR omitted).")
    .optional(),
  plutusScripts: z
    .array(parsedPlutusScriptNoCborSchema)
    .describe("Plutus scripts in the auxiliary data (CBOR omitted).")
    .optional(),
  preferAlonzoFormat: z.boolean().describe("CSL encoding flag of the auxiliary data block."),
});
export type ParsedAuxiliaryData = z.infer<typeof parsedAuxiliaryDataSchema>;
export function parseAuxiliaryData(auxiliaryData: CSL.AuxiliaryData): ParsedAuxiliaryData {
  const plutusScripts = auxiliaryData.plutus_scripts();
  const simpleScripts = auxiliaryData.native_scripts();
  const metadata = auxiliaryData.metadata();
  return {
    metadata: metadata ? parseMetadata(metadata) : undefined,
    simpleScripts: simpleScripts
      ? cslListToArr(simpleScripts, (s) => {
          const parsed = unwrap(parseScriptRef(CSL.ScriptRef.new_native_script(s)));
          assert(parsed.type === "simple");
          return parsed;
        })
      : undefined,
    plutusScripts: plutusScripts
      ? cslListToArr(plutusScripts, (s) => {
          const parsed = unwrap(parseScriptRef(CSL.ScriptRef.new_plutus_script(s)));
          assert(parsed.type === "plutus");
          return parsed;
        })
      : undefined,
    preferAlonzoFormat: auxiliaryData.prefer_alonzo_format(),
  };
}

export const parsedWitnessSetSchema = z.object({
  bootstraps: z
    .array(
      z.object({
        attributes: z.array(z.number()).describe("Byron address attributes as bytes."),
        chainCode: z.array(z.number()).describe("Chain code bytes."),
        signature: z.string().describe("Signature as hex."),
        vkey: z.string().describe("Verification key as hex."),
      }),
    )
    .describe("Byron-era witnesses.")
    .optional(),
  simpleScripts: z
    .array(parsedSimpleScriptNoCborSchema)
    .describe(
      "Embedded native scripts (CBOR omitted); json uses the same format as preloadedScripts.",
    )
    .optional(),
  plutusScripts: z
    .array(parsedPlutusScriptNoCborSchema)
    .describe("Embedded Plutus scripts (CBOR omitted).")
    .optional(),
  plutusData: z
    .array(plutusDataSchema)
    .describe("Datums carried in the witness set; json is added when a blueprint decodes them.")
    .optional(),
  redeemers: z
    .array(
      z.object({
        data: plutusDataSchema
          .omit({ hash: true })
          .describe(
            "Redeemer as CBOR hex, with json when a blueprint decodes it. Known issue: a mint redeemer is matched to the input at its index, so it rarely decodes and the call fails if that input does not exist.",
          ),
        exUnits: z
          .object({
            mem: z.string().describe("Memory units as a decimal string."),
            steps: z.string().describe("CPU steps as a decimal string."),
          })
          .describe("Execution units declared for the redeemer."),
        index: z
          .number()
          .describe(
            "Position of the redeemed item: input index for spend, policy index for mint, withdrawal index for withdraw, certificate index for publish.",
          ),
        tag: z
          .enum(validatorPurposes)
          .describe("Redeemer purpose: spend, mint, withdraw, publish, vote or propose."),
      }),
    )
    .describe("Redeemers of the transaction.")
    .optional(),
  vkeys: z
    .array(
      z.object({
        keyHash: z.string().describe("Blake2b-224 hash of the verification key (56-char hex)."),
        signature: z.string().describe("Ed25519 signature as hex."),
        vkey: z.string().describe("Verification key as hex."),
      }),
    )
    .describe("Key witnesses (signatures).")
    .optional(),
});
export type ParsedWitnessSet = z.infer<typeof parsedWitnessSetSchema>;
export function parseWitnessSet(witnessSet: CSL.TransactionWitnessSet): ParsedWitnessSet {
  const plutusScripts = witnessSet.plutus_scripts();
  const simpleScripts = witnessSet.native_scripts();
  const plutusData = witnessSet.plutus_data();
  const redeemers = witnessSet.redeemers();
  const vkeys = witnessSet.vkeys();
  return {
    bootstraps: witnessSet.bootstraps()?.to_js_value().map(camelCaseKeys),
    simpleScripts: simpleScripts
      ? cslListToArr(simpleScripts, (s) => {
          const parsed = unwrap(parseScriptRef(CSL.ScriptRef.new_native_script(s)));
          assert(parsed.type === "simple");
          return parsed;
        })
      : undefined,
    plutusScripts: plutusScripts
      ? cslListToArr(plutusScripts, (s) => {
          const parsed = unwrap(parseScriptRef(CSL.ScriptRef.new_plutus_script(s)));
          assert(parsed.type === "plutus");
          return parsed;
        })
      : undefined,
    plutusData: plutusData
      ? cslListToArr(plutusData, (d) => {
          const hex = d.to_hex();
          return {
            hex,
            hash: CSL.hash_plutus_data(d).to_hex(),
          };
        })
      : undefined,
    redeemers: redeemers
      ? cslListToArr(redeemers, (r) => ({
          index: Number(r.index().to_str()),
          exUnits: r.ex_units().to_js_value(),
          data: {
            hex: r.data().to_hex(),
          },
          tag: redeemerTagToValidatorPurpose(r.tag().to_js_value()),
        }))
      : undefined,
    vkeys: vkeys
      ? cslListToArr(vkeys, (vkey) => ({
          vkey: vkey.vkey().to_hex(),
          keyHash: vkey.vkey().public_key().hash().to_hex(),
          signature: vkey.signature().to_hex(),
        }))
      : undefined,
  };
}

export const parsedTransactionOutputSchema = z.object({
  address: z.string().describe("Output address in bech32."),
  paymentCredential: parsedCredentialSchema
    .describe(
      "Payment part of the address; absent for pointer addresses. Known issue: an output at a Byron address makes the whole call fail.",
    )
    .optional(),
  stakeCredential: parsedCredentialSchema
    .describe("Stake part of the address, when it has one.")
    .optional(),
  lovelace: z.string().describe("ADA amount in lovelace as a decimal string."),
  assets: z
    .array(
      z.object({
        policyId: z.string().describe("Policy id (56-char hex)."),
        assetName: z.string().describe("Asset-name bytes as hex."),
        quantity: z.string().describe("Amount as a decimal string."),
      }),
    )
    .describe("Native assets on the output; an empty array when none."),
  datum: z
    .discriminatedUnion("type", [
      z.object({
        type: z.literal("hash").describe("The output carries only a datum hash."),
        hash: z.string().describe("Datum hash (64-char hex)."),
      }),
      z
        .object({ type: z.literal("inline").describe("The output carries an inline datum.") })
        .merge(plutusDataSchema),
    ])
    .describe(
      "Datum hash only, or inline datum with its CBOR hex and hash; json is added when a blueprint decodes it.",
    )
    .optional(),
  script: parsedScriptNoCborSchema
    .describe("Reference script attached to the output (CBOR omitted).")
    .optional(),
});
export type ParsedTransactionOutput = z.infer<typeof parsedTransactionOutputSchema>;
export function parseTransactionOutput(output: CSL.TransactionOutput): ParsedTransactionOutput {
  const value = unwrap(fromValue(output.amount()));

  let datum: ParsedTransactionOutput["datum"] | undefined;
  const plutusData = output.plutus_data();
  const dataHash = output.data_hash();
  if (plutusData) {
    datum = {
      type: "inline",
      hash: dataHash?.to_hex() ?? hash_plutus_data(plutusData).to_hex(),
      hex: plutusData.to_hex(),
    };
  } else if (dataHash) {
    datum = {
      type: "hash",
      hash: dataHash.to_hex(),
    };
  }

  return {
    address: output.address().to_bech32(),
    ...getAddressCredentials({ address: output.address() }),
    datum,
    lovelace: value.lovelace.toString(),
    assets: value.assets.map((asset) => ({ ...asset, quantity: String(asset.quantity) })),
    script: unwrap(parseScriptRef(output.script_ref())),
  };
}

export const parsedTransactionInputSchema = z.object({
  outputRef: z
    .object({
      txHash: z.string().describe("Transaction hash (64-char hex)."),
      index: z.coerce.number().describe("Output index within that transaction."),
    })
    .describe("The spent UTXO reference."),
  output: parsedTransactionOutputSchema
    .describe("Content of the spent UTXO when Anvil's indexer knows it; absent otherwise.")
    .optional(),
});
export type ParsedTransactionInput = z.infer<typeof parsedTransactionInputSchema>;
export function parseTransactionInput(input: CSL.TransactionInput): ParsedTransactionInput {
  return {
    outputRef: parseOutputRef(input),
  };
}

export const parsedCertTypes = [
  "stakeRegistration",
  "stakeDeregistration",
  "stakeDelegation",
  "poolRegistration",
  "poolRetirement",
  "genesisKeyDelegation",
  "moveInstantaneousRewardsCert",
  "committeeHotAuth",
  "committeeColdResign",
  "dRepDeregistration",
  "dRepRegistration",
  "dRepUpdate",
  "stakeAndVoteDelegation",
  "stakeRegistrationAndDelegation",
  "stakeVoteRegistrationAndDelegation",
  "voteDelegation",
  "voteRegistrationAndDelegation",
] as const;
export const parsedCertSchema = z
  .object({
    type: z
      .enum(parsedCertTypes)
      .describe(
        "Certificate kind in camelCase (stakeRegistration, stakeDelegation, voteDelegation, dRepRegistration, poolRegistration, ...).",
      ),
  })
  .describe(
    "Certificate with its own fields camel-cased; credential fields are objects with type (key or script) and hash.",
  )
  .passthrough();
export type ParsedCert = z.infer<typeof parsedCertSchema>;
export function parseCert(input: CSL.Certificate): ParsedCert {
  const json = input.to_js_value();
  const typePascalCase = Object.keys(json)[0] as KeyOfUnion<typeof json>;
  const result: ParsedCert = {
    type: pascalToCamelCase(typePascalCase),
  };
  const data = json[typePascalCase as keyof typeof json] as unknown;
  if (typeof data === "object" && data !== null) {
    for (const key in data) {
      if (key.toLowerCase().endsWith("credential")) {
        const typedKey = key as keyof typeof data;
        data[typedKey] = getCredentialFromCsl(
          CSL.Credential.from_json(JSON.stringify(data[typedKey])),
        ) as never;
      }
    }
    const sanitized = nullAsUndefined(camelCaseKeys(data));
    Object.assign(result, sanitized);
  }
  return result;
}

export const parsedTransactionBodySchema = z.object({
  auxiliaryDataHash: z
    .string()
    .describe("Hash of the auxiliary data block (64-char hex).")
    .optional(),
  certs: z.array(parsedCertSchema).describe("Certificates in body order.").optional(),
  collateralInputs: z
    .array(parsedTransactionInputSchema)
    .describe("Collateral inputs, enriched like inputs.")
    .optional(),
  collateralOutput: parsedTransactionOutputSchema.describe("Collateral return output.").optional(),
  currentTreasuryValue: z.string().describe("Declared treasury value in lovelace.").optional(),
  donation: z.string().describe("Treasury donation in lovelace.").optional(),
  fee: z.string().describe("Fee paid in lovelace as a decimal string.").optional(),
  inputs: z
    .array(parsedTransactionInputSchema)
    .describe("UTXOs spent, in body order, each with output when the indexer knows it."),
  mint: z
    .array(
      z.object({
        policyId: z.string().describe("Policy id (56-char hex)."),
        assetName: z.string().describe("Asset-name bytes as hex."),
        quantity: z.string().describe("Signed amount as a decimal string."),
      }),
    )
    .describe("Minted (positive) and burned (negative) assets.")
    .optional(),
  networkId: z
    .union([z.literal(0), z.literal(1)])
    .describe("Network id declared in the body: 0 for testnets, 1 for mainnet.")
    .optional(),
  outputs: z.array(parsedTransactionOutputSchema).describe("Outputs created, in body order."),
  referenceInputs: z
    .array(parsedTransactionInputSchema)
    .describe("Read-only inputs, enriched like inputs.")
    .optional(),
  requiredSigners: z
    .array(z.string())
    .describe("Required signer key hashes (56-char hex).")
    .optional(),
  scriptDataHash: z
    .string()
    .describe("Hash over redeemers, datums and cost models (64-char hex).")
    .optional(),
  totalCollateral: z.string().describe("Declared total collateral in lovelace.").optional(),
  ttl: z
    .object({
      slot: z.string().describe("Slot number as a decimal string."),
      unixTime: z
        .string()
        .describe("Start of that slot as Unix time in milliseconds, decimal string."),
    })
    .describe("Upper validity bound.")
    .optional(),
  update: z
    .object({
      epoch: z.number().describe("Epoch the update targets."),
      proposedProtocolParameterUpdates: z
        .record(z.string(), z.unknown())
        .describe("Proposed parameter values keyed by genesis key hash."),
    })
    .describe("Legacy protocol-parameter update proposal (pre-Conway).")
    .optional(),
  validityStartInterval: z
    .object({
      slot: z.string().describe("Slot number as a decimal string."),
      unixTime: z
        .string()
        .describe("Start of that slot as Unix time in milliseconds, decimal string."),
    })
    .describe("Lower validity bound.")
    .optional(),
  votingProcedures: z
    .array(z.unknown())
    .describe("Conway votes as raw CSL JSON, camel-cased.")
    .optional(),
  votingProposals: z
    .array(z.unknown())
    .describe("Conway governance actions as raw CSL JSON, camel-cased.")
    .optional(),
  withdrawals: z
    .record(z.string())
    .describe("Reward withdrawals keyed by reward address, values in lovelace as decimal strings.")
    .optional(),
});
export type ParsedTransactionBody = z.infer<typeof parsedTransactionBodySchema>;
export function parseTransactionBody(
  body: CSL.TransactionBody,
  ctx: { network: Network },
): ParsedTransactionBody {
  const collateralInputs = body.collateral();
  const collateralOutput = body.collateral_return();
  const referenceInputs = body.reference_inputs();
  const mint = body.mint()?.to_js_value();
  const ttl = body.ttl_bignum()?.to_str();
  const validityStartInterval = body.validity_start_interval_bignum()?.to_str();
  const certs = body.certs();
  return {
    auxiliaryDataHash: body.auxiliary_data_hash()?.to_hex(),
    certs: certs ? cslListToArr(certs, parseCert) : undefined,
    collateralInputs: collateralInputs
      ? cslListToArr(collateralInputs, parseTransactionInput)
      : undefined,
    collateralOutput: collateralOutput ? parseTransactionOutput(collateralOutput) : undefined,
    currentTreasuryValue: body.current_treasury_value()?.to_str(),
    donation: body.donation()?.to_str(),
    fee: body.fee()?.to_str(),
    inputs: cslListToArr(body.inputs(), parseTransactionInput),
    mint: mint?.flatMap(([policyId, assets]) =>
      Object.entries(assets).map(([assetName, quantity]) => ({
        policyId,
        assetName,
        quantity,
      })),
    ),
    networkId: body.network_id()?.kind(),
    outputs: cslListToArr(body.outputs(), parseTransactionOutput),
    referenceInputs: referenceInputs
      ? cslListToArr(referenceInputs, parseTransactionInput)
      : undefined,
    requiredSigners: body.required_signers()?.to_js_value(),
    scriptDataHash: body.script_data_hash()?.to_hex(),
    totalCollateral: body.total_collateral()?.to_str(),
    ttl: ttl
      ? { slot: ttl, unixTime: slotToBeginUnixTime(Number(ttl), ctx).toString() }
      : undefined,
    update: camelCaseKeys(body.update()?.to_js_value()),
    validityStartInterval: validityStartInterval
      ? {
          slot: validityStartInterval,
          unixTime: slotToBeginUnixTime(Number(validityStartInterval), ctx).toString(),
        }
      : undefined,
    votingProcedures: camelCaseKeys(body.voting_procedures()?.to_js_value()),
    votingProposals: camelCaseKeys(body.voting_proposals()?.to_js_value()),
    withdrawals: body.withdrawals()?.to_js_value(),
  };
}

export const parsedTransactionSchema = z.object({
  auxiliaryData: parsedAuxiliaryDataSchema
    .describe(
      "Metadata and auxiliary scripts; present when the transaction has an auxiliary data block.",
    )
    .optional(),
  body: parsedTransactionBodySchema.describe("The decoded transaction body."),
  isValid: z
    .boolean()
    .describe(
      "The is_valid flag; false only for a transaction meant to fail phase-2 validation and forfeit its collateral.",
    ),
  witnessSet: parsedWitnessSetSchema.describe(
    "Signatures, scripts, datums and redeemers carried by the transaction.",
  ),
});
export type ParsedTransaction = z.infer<typeof parsedTransactionSchema>;
export function parseTransaction(
  tx: CSL.Transaction,
  ctx: { network: Network },
): ParsedTransaction {
  const auxiliaryData = tx.auxiliary_data();
  return {
    auxiliaryData: auxiliaryData ? parseAuxiliaryData(auxiliaryData) : undefined,
    body: parseTransactionBody(tx.body(), ctx),
    isValid: tx.is_valid(),
    witnessSet: parseWitnessSet(tx.witness_set()),
  };
}
