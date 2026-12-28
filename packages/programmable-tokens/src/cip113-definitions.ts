import type { Definitions } from "@ada-anvil/plutus-data";

/** Modified from https://github.com/cardano-foundation/cip113-programmable-tokens/blob/6b75ba3286b4692ca23059ff51285db357fb09c6/plutus.json */
export const cip113Definitions = {
  ByteArray: {
    title: "ByteArray",
    dataType: "bytes",
  },
  Data: {
    title: "Data",
    description: "Any Plutus data.",
  },
  Int: {
    dataType: "integer",
  },
  "List<multisig/MultisigScript>": {
    dataType: "list",
    items: {
      $ref: "#/definitions/multisig~1MultisigScript",
    },
  },
  "List<types/RegistryProof>": {
    dataType: "list",
    items: {
      $ref: "#/definitions/types~1RegistryProof",
    },
  },
  "Option<cardano/address/Credential>": {
    title: "Option",
    anyOf: [
      {
        title: "Some",
        description: "An optional value.",
        dataType: "constructor",
        index: 0,
        fields: [
          {
            $ref: "#/definitions/cardano~1address~1Credential",
          },
        ],
      },
      {
        title: "None",
        description: "Nothing.",
        dataType: "constructor",
        index: 1,
        fields: [],
      },
    ],
  },
  "aiken/crypto/ScriptHash": {
    title: "ScriptHash",
    dataType: "bytes",
  },
  "aiken/crypto/VerificationKeyHash": {
    title: "VerificationKeyHash",
    dataType: "bytes",
  },
  "cardano/address/Credential": {
    title: "Credential",
    description:
      "A general structure for representing an on-chain `Credential`.\n\n Credentials are always one of two kinds: a direct public/private key\n pair, or a script (native or Plutus).",
    anyOf: [
      {
        title: "VerificationKey",
        dataType: "constructor",
        index: 0,
        fields: [
          {
            $ref: "#/definitions/aiken~1crypto~1VerificationKeyHash",
          },
        ],
      },
      {
        title: "Script",
        dataType: "constructor",
        index: 1,
        fields: [
          {
            $ref: "#/definitions/aiken~1crypto~1ScriptHash",
          },
        ],
      },
    ],
  },
  "cardano/assets/PolicyId": {
    title: "PolicyId",
    dataType: "bytes",
  },
  "cardano/transaction/OutputReference": {
    title: "OutputReference",
    description:
      "An `OutputReference` is a unique reference to an output on-chain. The `output_index`\n corresponds to the position in the output list of the transaction (identified by its id)\n that produced that output",
    anyOf: [
      {
        title: "OutputReference",
        dataType: "constructor",
        index: 0,
        fields: [
          {
            title: "transaction_id",
            $ref: "#/definitions/ByteArray",
          },
          {
            title: "output_index",
            $ref: "#/definitions/Int",
          },
        ],
      },
    ],
  },
  "multisig/MultisigScript": {
    title: "MultisigScript",
    anyOf: [
      {
        title: "Signature",
        dataType: "constructor",
        index: 0,
        fields: [
          {
            title: "key_hash",
            $ref: "#/definitions/ByteArray",
          },
        ],
      },
      {
        title: "AllOf",
        dataType: "constructor",
        index: 1,
        fields: [
          {
            title: "scripts",
            $ref: "#/definitions/List<multisig~1MultisigScript>",
          },
        ],
      },
      {
        title: "AnyOf",
        dataType: "constructor",
        index: 2,
        fields: [
          {
            title: "scripts",
            $ref: "#/definitions/List<multisig~1MultisigScript>",
          },
        ],
      },
      {
        title: "AtLeast",
        dataType: "constructor",
        index: 3,
        fields: [
          {
            title: "required",
            $ref: "#/definitions/Int",
          },
          {
            title: "scripts",
            $ref: "#/definitions/List<multisig~1MultisigScript>",
          },
        ],
      },
      {
        title: "Before",
        dataType: "constructor",
        index: 4,
        fields: [
          {
            title: "time",
            $ref: "#/definitions/Int",
          },
        ],
      },
      {
        title: "After",
        dataType: "constructor",
        index: 5,
        fields: [
          {
            title: "time",
            $ref: "#/definitions/Int",
          },
        ],
      },
      {
        title: "Script",
        dataType: "constructor",
        index: 6,
        fields: [
          {
            title: "script_hash",
            $ref: "#/definitions/ByteArray",
          },
        ],
      },
    ],
  },
  "programmable_logic/params/ProtocolParams": {
    title: "ProtocolParams",
    description:
      "Protocol parameters stored on-chain, referenced by every programmable-token\n transaction. **Every field here has a named on-chain reader** - that is the\n rule this record is kept to. A writable field nothing reads is a trap: an\n operator rewrites it, the transaction succeeds, and nothing changes.\n\n Fields are ordered by read-frequency / hot-path depth. `programmable_logic_global_cred` sits at\n field 0 because `programmable_logic_base` reads it once per programmable\n INPUT - the only per-input read in the protocol - so it pays no `tail_list`\n step at all.\n\n **Two phases for field order.** BEFORE genesis, order by read frequency\n and nothing else - no datum exists yet, so nothing can be misread, and\n this is the last moment the layout is free. AFTER genesis, a new field is\n APPENDED, never inserted: the accessors below are positional\n `head_list`/`tail_list` chains over raw `unconstr_fields`, so a field added\n at the end costs every deployed reader exactly nothing, while one inserted\n anywhere else silently deepens - or worse, silently re-points - a hot\n accessor.\n\n What is NOT here, and why:\n   * `programmable_logic_base_cred`, `registry_node_cs` and the seizure datum\n     bound are compile-time PARAMETERS of the delegates. A frozen value\n     never needs to be a datum read - it only needs baking into whatever\n     artifact is itself the replaceable unit, and the delegates are exactly\n     that. Removing a field is stronger than freezing it, but only over\n     that field: no upgrade can edit these in place, while the VALUES stay\n     reachable one hop away, through a dispatch-layer swap that installs\n     delegates applied with the values of the authority's choosing.\n   * the three delegate HASHES are baked into `programmable_logic_global`,\n     which is why it never reads this datum. The trust chain is\n     PLB -> params -> PLG -> delegate.\n   * `transfer_cred` / `third_party_cred` remain because `issuance_logic`\n     sits on a DIFFERENT chain: it must locate a delegate's REDEEMER to prove\n     that delegate covered a minting policy's registry node (Finding 04\n     precise delegation). Reading them at runtime is what stops a delegate\n     upgrade stranding issuance.\n   * `issuance_logic_cred` is the replaceable half of issuance (#129). The\n     per-token `issuance_mint` policy is permanent by construction - its\n     hash IS the token's policy id - so every rule that may change lives\n     behind this credential instead.",
    anyOf: [
      {
        title: "ProtocolParams",
        dataType: "constructor",
        index: 0,
        fields: [
          {
            title: "programmable_logic_global_cred",
            description:
              "Field 0 - credential of the `programmable_logic_global` dispatcher.\n **The hot field**: `programmable_logic_base` reads it on every\n programmable input and requires its withdraw-0. This one field IS the\n upgrade mechanism - rewriting it swaps the entire dispatch layer without\n moving PLB's hash, and therefore without moving a single token address.\n First because it is the only per-input read: its accessor walks nothing.",
            $ref: "#/definitions/cardano~1address~1Credential",
          },
          {
            title: "issuance_logic_cred",
            description:
              "Field 1 - credential of the `issuance_logic` withdraw-0 validator (issue\n #129). Read ONLY by `issuance_mint`, the permanent per-token policy, to\n learn which script currently carries the protocol's issuance rules and\n to require its withdraw-0. Rewriting this field is how those rules are\n upgraded for EVERY token, including ones already minted - the permanent\n policy's bytes never move, so neither does any policy id. Sits at 1\n because it is read once per `issuance_mint` EXECUTION - the ledger runs\n that policy once per programmable policy minted or burned, so a\n multi-policy transaction repeats the read - which is the second-hottest\n read after PLB's.",
            $ref: "#/definitions/cardano~1address~1Credential",
          },
          {
            title: "transfer_cred",
            description:
              "Field 2 - credential of the `transfer` withdraw-0 validator. Read ONLY by\n `issuance_logic`, to locate that validator's redeemer and check it names\n the minting policy's own registry node. PLB does not read it.",
            $ref: "#/definitions/cardano~1address~1Credential",
          },
          {
            title: "third_party_cred",
            description:
              "Field 3 - credential of the `third_party` (seize / clawback / freeze)\n withdraw-0 validator. Read ONLY by `issuance_logic`, same reason as\n `transfer_cred`.",
            $ref: "#/definitions/cardano~1address~1Credential",
          },
          {
            title: "upgrade_cred",
            description:
              "Field 4 - credential of the upgrade-authority withdraw-0 validator\n (trampoline 2). Read only by `protocol_params` - at genesis for\n well-formedness, and on every spend to decide *who* may rewrite this\n datum. A datum field rather than a script parameter so the authority\n itself can be swapped in place.",
            $ref: "#/definitions/cardano~1address~1Credential",
          },
          {
            title: "pending_upgrade_cred",
            description:
              "Field 5 - the INCOMING upgrade authority while a handover is in flight,\n `None` at rest. Read by `protocol_params` on both the mint and spend\n paths; at genesis the field must be `None`, so a protocol cannot be\n born mid-handover.\n\n Rewriting `upgrade_cred` in one step is forbidden: a hash for a script\n that was never deployed, or a typo, hands the protocol to nobody and\n there is no repair path, because the credential named here is the only\n one that can authorise the next spend. So a handover is two phases -\n the sitting authority NOMINATES here, and the nominee ACTIVATES itself\n by presenting its own withdraw-0, which is what proves it exists, runs\n and consents. Until then the sitting authority can clear this field.\n\n Deliberately not a co-signature rule (issue #125) requiring the\n incoming credential's withdraw-0 in the same transaction as the\n nomination - that would silently restrict who may become the upgrade\n authority to parties that can be scheduled into someone else's\n transaction, excluding a governance action, or any authority that\n assembles its approval over days. Two phases demand the same evidence\n without the coordination.",
            $ref: "#/definitions/Option<cardano~1address~1Credential>",
          },
        ],
      },
    ],
  },
  "registry_node/RegistryNode": {
    title: "RegistryNode",
    description:
      "Registry node in the linked list of registered programmable token policies\n This represents an entry in the CIP-113 registry.\n\n Field order is load-bearing: it determines the CBOR layout consumed by both\n on-chain and off-chain code. The four script-credential fields are ordered\n by the natural lifecycle of a programmable token - `minting_logic_script`\n (mint), `transfer_logic_script` (transfer), `third_party_logic_script`\n (third-party), `unfracking_logic_script` (unfracking) - with\n `minting_logic_script` first because registration is the earliest event in a\n token's lifetime.",
    anyOf: [
      {
        title: "RegistryNode",
        dataType: "constructor",
        index: 0,
        fields: [
          {
            title: "key",
            description: "The key (currency symbol) of the programmable token policy",
            $ref: "#/definitions/ByteArray",
          },
          {
            title: "next",
            description: "The next key in lexicographical order (for linked list traversal)",
            $ref: "#/definitions/ByteArray",
          },
          {
            title: "minting_logic_script",
            description:
              "The minting logic script credential. The token module's withdraw-0 minting\n logic finds its own registry node by equality on this field - that gives\n it the `key` (the policy id) without recomputing the issuance hash.\n The `registry` validator's mint handler also cryptographically binds\n this field to the policy id\n via `expect_programmable_token_id_valid`, so the field cannot lie.",
            $ref: "#/definitions/cardano~1address~1Credential",
          },
          {
            title: "transfer_logic_script",
            description: "The transfer logic script credential that validates token transfers",
            $ref: "#/definitions/cardano~1address~1Credential",
          },
          {
            title: "third_party_logic_script",
            description:
              "The third party transfer logic script credential that handles third-party actions (seizure, etc.)",
            $ref: "#/definitions/cardano~1address~1Credential",
          },
          {
            title: "unfracking_logic_script",
            description:
              "Credential whose withdraw-0 must be invoked by any unfracking action\n touching this policy - the issuer-declared unfracking constraint\n hook. `empty_vkey` means unfracking is FORBIDDEN for this policy\n (least permission by default: no script, no party). A `Script`\n credential delegates to the issuer's hook validator; a\n `VerificationKey` credential gives signature-gated unfracking (a\n withdrawal against a vkey reward account requires that key's\n signature). Sits at index 5, keeping the four logic-credential\n fields contiguous (2-5) ahead of the scalar `global_state_cs`.\n Freely mutable through the registry-node update path, like the\n other logic fields.",
            $ref: "#/definitions/cardano~1address~1Credential",
          },
          {
            title: "global_state_cs",
            description: "Optional global state NFT currency symbol for this policy",
            $ref: "#/definitions/ByteArray",
          },
        ],
      },
    ],
  },
  "types/BaseSpendRedeemer": {
    title: "BaseSpendRedeemer",
    description:
      "Redeemer of the `programmable_logic_base` spend validator.\n\n PLB runs once per programmable-token input, so its cost is multiplied by\n every such input in the transaction - which is why it does the smallest\n job in the protocol: locate the params datum, read ONE credential\n (`programmable_logic_global_cred`, field 0), and require that credential's withdraw-0 at the\n witnessed index. No arm, no `when`, no choice of accessor.\n\n It witnesses WHERE the dispatcher's credential sits in the ledger-ordered\n withdrawal map (Script credentials first, then VerificationKey, bytewise\n within each), so the check is a direct `list.expect_at` - O(`wdrl_idx`) cell\n drops with no comparison on the way - plus one equality, instead of a scan\n that compares at every entry.\n\n Self-validating: a wrong `wdrl_idx` resolves to some other credential and\n the equality fails, so a dishonest witness can only invalidate its own\n transaction.",
    anyOf: [
      {
        title: "BaseSpendRedeemer",
        dataType: "constructor",
        index: 0,
        fields: [
          {
            title: "params_idx",
            description: "Index of the protocol-params NFT UTxO in `reference_inputs`.",
            $ref: "#/definitions/Int",
          },
          {
            title: "wdrl_idx",
            description:
              "Index of `programmable_logic_global_cred`'s entry in the ledger-ordered withdrawal map.",
            $ref: "#/definitions/Int",
          },
        ],
      },
    ],
  },
  "types/IssuanceLogicRedeemer": {
    title: "IssuanceLogicRedeemer",
    dataType: "map",
    keys: {
      $ref: "#/definitions/cardano~1assets~1PolicyId",
    },
    values: {
      $ref: "#/definitions/types~1MintingRegistryProof",
    },
  },
  "types/IssuanceMintRedeemer": {
    title: "IssuanceMintRedeemer",
    description:
      "Redeemer of the PERMANENT issuance policy (`issuance_mint`, issue #129):\n nothing but an index hint locating the protocol-params UTxO among the\n reference inputs. Everything that could ever change - registry proofs,\n custody, delegate redeemer shapes - travels in `IssuanceLogicRedeemer`\n instead, so this type can stay frozen for as long as any token exists.",
    anyOf: [
      {
        title: "IssuanceMintRedeemer",
        dataType: "constructor",
        index: 0,
        fields: [
          {
            title: "params_idx",
            $ref: "#/definitions/Int",
          },
        ],
      },
    ],
  },
  "types/MintingRegistryProof": {
    title: "MintingRegistryProof",
    description:
      "Per-policy registry proof carried in `IssuanceLogicRedeemer`.\n\n The redeemer is the registry proof itself - a `RefInput` index for a\n subsequent mint (registry node already exists), or an `OutputIndex` for\n the first mint (registry node being created in the same tx).\n\n The token module's withdraw-0 invocation (proof of instance) is checked by\n `issuance_mint` directly against its `minting_logic_cred` parameter - no\n separate redeemer field needed. The validator parameter is baked into\n the policy id at compile time and pinned to `registry.minting_logic_script`\n by the cryptographic binding in the registry validator's mint handler, so\n collision-resistance of blake2b_224 forces credential agreement without a\n runtime equality check on the redeemer.",
    anyOf: [
      {
        title: "RefInput",
        dataType: "constructor",
        index: 0,
        fields: [
          {
            title: "index",
            $ref: "#/definitions/Int",
          },
        ],
      },
      {
        title: "OutputIndex",
        dataType: "constructor",
        index: 1,
        fields: [
          {
            title: "index",
            $ref: "#/definitions/Int",
          },
        ],
      },
    ],
  },
  "types/ProgrammableLogicGlobalRedeemer": {
    title: "ProgrammableLogicGlobalRedeemer",
    description:
      'Redeemer of the `programmable_logic_global` dispatcher.\n\n PLG is reached from PLB (which named it via `programmable_logic_global_cred`) and does exactly one\n thing: prove that the delegate for the chosen ACTION was invoked. The three\n delegate hashes are compile-time parameters of PLG, so it never reads the\n params datum - the trust chain is PLB -> params -> PLG -> delegate, and PLG\n is the link that turns "some dispatcher ran" into "the right delegate ran".\n\n The arms carry NO payload on purpose. Everything a delegate needs - registry\n proofs, node indices, output offsets - travels in that delegate\'s OWN\n redeemer, where the delegate itself validates it. Duplicating any of it here\n would create a second, unchecked claim about the same fact, and forcing the\n two to agree would mean PLG decoding the delegate\'s redeemer - which is\n exactly the work this design exists to avoid.',
    anyOf: [
      {
        title: "TransferAct",
        description: "An ordinary transfer: requires the `transfer` validator's withdraw-0.",
        dataType: "constructor",
        index: 0,
        fields: [],
      },
      {
        title: "ThirdPartyAct",
        description:
          "A third-party action (seize / clawback / freeze enforcement): requires\n the `third_party` validator's withdraw-0.",
        dataType: "constructor",
        index: 1,
        fields: [],
      },
      {
        title: "UnfrackingAct",
        description:
          "Holder-driven same-owner restructuring (Finding 17): requires the\n `unfracking` validator's withdraw-0.",
        dataType: "constructor",
        index: 2,
        fields: [],
      },
    ],
  },
  "types/ProtocolParamsRedeemer": {
    title: "ProtocolParamsRedeemer",
    description:
      "Redeemer of the `protocol_params` SPEND handler - which of the three\n upgrade-path transaction shapes this is.\n\n The arms carry NO payload, for the same reason\n `ProgrammableLogicGlobalRedeemer`'s do not: every value the branch needs is\n already in the continuing datum, which is validated regardless. A\n credential repeated here would be a second, unchecked claim about the same\n fact, and forcing the two to agree costs a comparison that buys nothing.\n\n The arms exist to make each transaction DECLARE its intent, so that each\n branch is one closed rule set rather than a disjunction the reader has to\n solve. Note what that buys beyond legibility: because `ProtocolUpgrade`\n freezes the nomination and `NominateAuthority` freezes everything else, a\n nomination can never ride along inside a parameter change. Anyone watching\n the chain sees an authority handover begin as its own transaction.\n\n Audit-3 finding 02 (issue #124) is about the PLB redeemer carrying action\n variants: PLB stays action-agnostic because its hash is baked into every\n token address, so an action set change there would be a token-address\n migration. `protocol_params` is the upgrade path itself - replacing it is\n a redeploy by definition - so there is no such coupling to protect here.",
    anyOf: [
      {
        title: "ProtocolUpgrade",
        description:
          "Rewrite mutable protocol wiring. May change `programmable_logic_global_cred`,\n `issuance_logic_cred`, `transfer_cred` and `third_party_cred`; may NOT\n touch `upgrade_cred` or the nomination. Authorised by the sitting\n `upgrade_cred`'s withdraw-0.",
        dataType: "constructor",
        index: 0,
        fields: [],
      },
      {
        title: "NominateAuthority",
        description:
          "Phase 1 of a handover: set (or clear) `pending_upgrade_cred` and nothing\n else. `Some(c)` nominates or re-nominates, `None` revokes. Authorised by\n the sitting `upgrade_cred`'s withdraw-0.",
        dataType: "constructor",
        index: 1,
        fields: [],
      },
      {
        title: "PromoteAuthority",
        description:
          "Phase 2 of a handover: the standing nominee becomes `upgrade_cred` and\n the nomination clears; nothing else moves. Authorised by the NOMINEE's\n own withdraw-0 - the evidence that it exists, runs and consents.",
        dataType: "constructor",
        index: 2,
        fields: [],
      },
    ],
  },
  "types/RegistryProof": {
    title: "RegistryProof",
    description: "Proof that a token is (or is not) in the registry",
    anyOf: [
      {
        title: "TokenExists",
        description: "Token exists in the registry at this reference input index",
        dataType: "constructor",
        index: 0,
        fields: [
          {
            title: "node_idx",
            $ref: "#/definitions/Int",
          },
        ],
      },
      {
        title: "TokenDoesNotExist",
        description: "Token does not exist (proof via covering node at this index)",
        dataType: "constructor",
        index: 1,
        fields: [
          {
            title: "node_idx",
            $ref: "#/definitions/Int",
          },
        ],
      },
    ],
  },
  "types/RegistryRedeemer": {
    title: "RegistryRedeemer",
    description: "Redeemer for registry minting policy (linked list operations)",
    anyOf: [
      {
        title: "RegistryInit",
        description: "Initialize the registry with the origin node",
        dataType: "constructor",
        index: 0,
        fields: [],
      },
      {
        title: "RegistryInsert",
        description:
          "Insert a new programmable token policy into the registry.\n\n `minting_logic_script` is the credential of the token module's\n withdraw-0 minting logic. The `registry` mint handler enforces that:\n   * the new node's datum field `minting_logic_script` equals this\n     value (datum-matches-redeemer check, prevents the registrar\n     from writing a different credential into the datum than they\n     claim in the redeemer);\n   * the issuance template parameterised with this credential hashes\n     to `key` (cryptographic binding: the `hashed_param` used in the\n     policy id derivation is the inner 28-byte hash of this\n     credential - derived inside the validator, NOT supplied as a\n     separate redeemer field);\n   * the token module's withdraw-0 logic is invoked\n     (`minting_logic_script` in `tx.withdrawals`).\n\n Whether the registration also carries a first mint of the new\n policy is NOT constrained by the `registry` mint handler: a first mint in the\n same tx is validated by `issuance_mint` as usual, and registering\n without any mint is equally valid (useful for real-world-asset\n issuance or supply-aware token modules that must initialise global\n state before any token exists). A token module that wants a strict\n register-then-mint lifecycle must enforce it in its own minting\n logic.",
        dataType: "constructor",
        index: 1,
        fields: [
          {
            title: "key",
            $ref: "#/definitions/ByteArray",
          },
          {
            title: "minting_logic_script",
            $ref: "#/definitions/cardano~1address~1Credential",
          },
        ],
      },
    ],
  },
  "types/ThirdPartyRedeemer": {
    title: "ThirdPartyRedeemer",
    description:
      "Redeemer of the standalone `third_party` withdraw-0 validator.\n Same index-hint discipline as `UnfrackingRedeemer`: a third-party\n (seize / clawback / freeze-enforcement) action names its subject\n policy's registry node and pairs every acted-on PLB input positionally\n with a continuing output starting at `outputs_start_idx`.",
    anyOf: [
      {
        title: "ThirdPartyRedeemer",
        dataType: "constructor",
        index: 0,
        fields: [
          {
            title: "registry_node_idx",
            description: "Index of the subject policy's registry node in reference inputs",
            $ref: "#/definitions/Int",
          },
          {
            title: "outputs_start_idx",
            description: "Starting index in outputs where processed outputs begin",
            $ref: "#/definitions/Int",
          },
        ],
      },
    ],
  },
  "types/TransferRedeemer": {
    title: "TransferRedeemer",
    description:
      "Redeemer of the `transfer` withdraw-0 validator - the script every\n ordinary programmable-token transfer is dispatched to, by\n `programmable_logic_global` under a `TransferAct` arm.\n\n This redeemer carries no `params_idx`: the `transfer` validator does not\n read the protocol-params datum. `programmable_logic_base_cred`,\n `registry_node_cs` and the seizure datum bound are compile-time parameters\n of the validator instead. Same for the standalone `third_party` and\n `unfracking` redeemers.",
    anyOf: [
      {
        title: "TransferRedeemer",
        dataType: "constructor",
        index: 0,
        fields: [
          {
            title: "proofs",
            description: "One registry proof per distinct spent policy, in ascending policy order",
            $ref: "#/definitions/List<types~1RegistryProof>",
          },
        ],
      },
    ],
  },
  "types/UnfrackingRedeemer": {
    title: "UnfrackingRedeemer",
    description:
      "Redeemer of the standalone `unfracking` withdraw-0 validator.\n Same index-hint discipline as `ThirdPartyRedeemer`: an unfracking action\n is single-policy, names its registry node, and pairs every PLB input\n positionally with a continuing output starting at `outputs_start_idx`.",
    anyOf: [
      {
        title: "UnfrackingRedeemer",
        dataType: "constructor",
        index: 0,
        fields: [
          {
            title: "registry_node_idx",
            description: "Index of the acted-on policy's registry node in reference inputs",
            $ref: "#/definitions/Int",
          },
          {
            title: "outputs_start_idx",
            description: "Starting index in outputs where the paired continuing outputs begin",
            $ref: "#/definitions/Int",
          },
        ],
      },
    ],
  },
} satisfies Definitions;
