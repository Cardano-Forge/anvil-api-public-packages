import type { Definitions } from "@ada-anvil/plutus-data";

/** Taken from https://github.com/Cardano-Forge/cip113-contract/blob/54d97ced3f0c2de8d6d22ebd615653b2a34e7957/plutus.json */
export const substdDefinitions = {
  Bool: {
    title: "Bool",
    anyOf: [
      {
        title: "False",
        dataType: "constructor",
        index: 0,
        fields: [],
      },
      {
        title: "True",
        dataType: "constructor",
        index: 1,
        fields: [],
      },
    ],
  },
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
  "List<ByteArray>": {
    dataType: "list",
    items: {
      $ref: "#/definitions/ByteArray",
    },
  },
  "List<Int>": {
    dataType: "list",
    items: {
      $ref: "#/definitions/Int",
    },
  },
  "List<aiken/crypto/ScriptHash>": {
    dataType: "list",
    items: {
      $ref: "#/definitions/aiken~1crypto~1ScriptHash",
    },
  },
  "List<core_rules/InputProofIndices>": {
    dataType: "list",
    items: {
      $ref: "#/definitions/core_rules~1InputProofIndices",
    },
  },
  "List<core_rules/ListProofs>": {
    dataType: "list",
    items: {
      $ref: "#/definitions/core_rules~1ListProofs",
    },
  },
  "List<core_rules/OutputProofIndices>": {
    dataType: "list",
    items: {
      $ref: "#/definitions/core_rules~1OutputProofIndices",
    },
  },
  "List<core_rules/PolicyCheck>": {
    dataType: "list",
    items: {
      $ref: "#/definitions/core_rules~1PolicyCheck",
    },
  },
  "List<lists/ListEdit>": {
    dataType: "list",
    items: {
      $ref: "#/definitions/lists~1ListEdit",
    },
  },
  "List<types/ListId>": {
    dataType: "list",
    items: {
      $ref: "#/definitions/types~1ListId",
    },
  },
  "List<wayup/Payout>": {
    dataType: "list",
    items: {
      $ref: "#/definitions/wayup~1Payout",
    },
  },
  "List<wayup/SwapAction>": {
    dataType: "list",
    items: {
      $ref: "#/definitions/wayup~1SwapAction",
    },
  },
  "Option<Int>": {
    title: "Option",
    anyOf: [
      {
        title: "Some",
        description: "An optional value.",
        dataType: "constructor",
        index: 0,
        fields: [
          {
            $ref: "#/definitions/Int",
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
  "Option<cardano/address/StakeCredential>": {
    title: "Option",
    anyOf: [
      {
        title: "Some",
        description: "An optional value.",
        dataType: "constructor",
        index: 0,
        fields: [
          {
            $ref: "#/definitions/cardano~1address~1StakeCredential",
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
  "Option<core_rules/Window>": {
    title: "Option",
    anyOf: [
      {
        title: "Some",
        description: "An optional value.",
        dataType: "constructor",
        index: 0,
        fields: [
          {
            $ref: "#/definitions/core_rules~1Window",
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
  "Pairs<aiken/crypto/ScriptHash,Data>": {
    title: "Pairs<ScriptHash, Data>",
    dataType: "map",
    keys: {
      $ref: "#/definitions/aiken~1crypto~1ScriptHash",
    },
    values: {
      $ref: "#/definitions/Data",
    },
  },
  "Pairs<cardano/assets/AssetName,Int>": {
    title: "Pairs<AssetName, Int>",
    dataType: "map",
    keys: {
      $ref: "#/definitions/cardano~1assets~1AssetName",
    },
    values: {
      $ref: "#/definitions/Int",
    },
  },
  "Pairs<cardano/assets/PolicyId,wayup/PolicyRequest>": {
    title: "Pairs<PolicyId, PolicyRequest>",
    dataType: "map",
    keys: {
      $ref: "#/definitions/cardano~1assets~1PolicyId",
    },
    values: {
      $ref: "#/definitions/wayup~1PolicyRequest",
    },
  },
  "aiken/crypto/ScriptHash": {
    title: "ScriptHash",
    dataType: "bytes",
  },
  "aiken/crypto/VerificationKeyHash": {
    title: "VerificationKeyHash",
    dataType: "bytes",
  },
  "cardano/address/Address": {
    title: "Address",
    description:
      "A Cardano `Address` typically holding one or two credential references.\n\n Note that legacy bootstrap addresses (a.k.a. 'Byron addresses') are\n completely excluded from Plutus contexts. Thus, from an on-chain\n perspective only exists addresses of type 00, 01, ..., 07 as detailed\n in [CIP-0019 :: Shelley Addresses](https://github.com/cardano-foundation/CIPs/tree/master/CIP-0019/#shelley-addresses).",
    anyOf: [
      {
        title: "Address",
        dataType: "constructor",
        index: 0,
        fields: [
          {
            title: "payment_credential",
            $ref: "#/definitions/cardano~1address~1PaymentCredential",
          },
          {
            title: "stake_credential",
            $ref: "#/definitions/Option<cardano~1address~1StakeCredential>",
          },
        ],
      },
    ],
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
  "cardano/address/PaymentCredential": {
    title: "PaymentCredential",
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
  "cardano/address/StakeCredential": {
    title: "StakeCredential",
    description:
      "Represent a type of object that can be represented either inline (by hash)\n or via a reference (i.e. a pointer to an on-chain location).\n\n This is mainly use for capturing pointers to a stake credential\n registration certificate in the case of so-called pointer addresses.",
    anyOf: [
      {
        title: "Inline",
        dataType: "constructor",
        index: 0,
        fields: [
          {
            $ref: "#/definitions/cardano~1address~1Credential",
          },
        ],
      },
      {
        title: "Pointer",
        dataType: "constructor",
        index: 1,
        fields: [
          {
            title: "slot_number",
            $ref: "#/definitions/Int",
          },
          {
            title: "transaction_index",
            $ref: "#/definitions/Int",
          },
          {
            title: "certificate_index",
            $ref: "#/definitions/Int",
          },
        ],
      },
    ],
  },
  "cardano/assets/AssetName": {
    title: "AssetName",
    dataType: "bytes",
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
  "colors/MintLogicRedeemer": {
    title: "MintLogicRedeemer",
    anyOf: [
      {
        title: "Register",
        dataType: "constructor",
        index: 0,
        fields: [
          {
            title: "registry_node_output_index",
            $ref: "#/definitions/Int",
          },
        ],
      },
      {
        title: "UpdateNode",
        dataType: "constructor",
        index: 1,
        fields: [
          {
            title: "registry_node_input_index",
            $ref: "#/definitions/Int",
          },
          {
            title: "registry_node_output_index",
            $ref: "#/definitions/Int",
          },
        ],
      },
      {
        title: "Mint",
        dataType: "constructor",
        index: 2,
        fields: [
          {
            title: "registry_node_reference_index",
            $ref: "#/definitions/Int",
          },
          {
            title: "counter_input_index",
            $ref: "#/definitions/Int",
          },
          {
            title: "counter_output_index",
            $ref: "#/definitions/Int",
          },
        ],
      },
      {
        title: "Burn",
        dataType: "constructor",
        index: 3,
        fields: [
          {
            title: "registry_node_reference_index",
            $ref: "#/definitions/Int",
          },
        ],
      },
    ],
  },
  "core_rules/Allow": {
    title: "Allow",
    anyOf: [
      {
        title: "Members",
        dataType: "constructor",
        index: 0,
        fields: [
          {
            $ref: "#/definitions/List<types~1ListId>",
          },
        ],
      },
      {
        title: "Anyone",
        dataType: "constructor",
        index: 1,
        fields: [],
      },
    ],
  },
  "core_rules/CoreRulesRedeemer": {
    title: "CoreRulesRedeemer",
    anyOf: [
      {
        title: "CoreRulesRedeemer",
        dataType: "constructor",
        index: 0,
        fields: [
          {
            title: "policies",
            description:
              "One per distinct policy in programmable inputs and in the mint, ascending.",
            $ref: "#/definitions/List<core_rules~1PolicyCheck>",
          },
        ],
      },
    ],
  },
  "core_rules/CoreRulesSettings": {
    title: "CoreRulesSettings",
    anyOf: [
      {
        title: "CoreRulesSettings",
        dataType: "constructor",
        index: 0,
        fields: [
          {
            title: "paused",
            $ref: "#/definitions/Bool",
          },
          {
            title: "lock",
            $ref: "#/definitions/Option<core_rules~1Window>",
          },
          {
            title: "owners_receiving",
            $ref: "#/definitions/core_rules~1Lists",
          },
          {
            title: "owners_sending",
            $ref: "#/definitions/core_rules~1Lists",
          },
          {
            title: "scripts_receiving",
            $ref: "#/definitions/core_rules~1Lists",
          },
          {
            title: "scripts_sending",
            $ref: "#/definitions/core_rules~1Lists",
          },
        ],
      },
    ],
  },
  "core_rules/InputProofIndices": {
    title: "InputProofIndices",
    anyOf: [
      {
        title: "InputProofIndices",
        dataType: "constructor",
        index: 0,
        fields: [
          {
            title: "owner_index",
            $ref: "#/definitions/Int",
          },
          {
            title: "script_index",
            $ref: "#/definitions/Option<Int>",
          },
        ],
      },
    ],
  },
  "core_rules/ListProofs": {
    title: "ListProofs",
    anyOf: [
      {
        title: "ListProofs",
        dataType: "constructor",
        index: 0,
        fields: [
          {
            title: "credential",
            $ref: "#/definitions/cardano~1address~1Credential",
          },
          {
            title: "deny_proofs",
            $ref: "#/definitions/List<Int>",
          },
          {
            title: "allow_proof",
            $ref: "#/definitions/Option<Int>",
          },
        ],
      },
    ],
  },
  "core_rules/Lists": {
    title: "Lists",
    anyOf: [
      {
        title: "Lists",
        dataType: "constructor",
        index: 0,
        fields: [
          {
            title: "allow",
            $ref: "#/definitions/core_rules~1Allow",
          },
          {
            title: "deny",
            $ref: "#/definitions/List<types~1ListId>",
          },
        ],
      },
    ],
  },
  "core_rules/OutputProofIndices": {
    title: "OutputProofIndices",
    anyOf: [
      {
        title: "OutputProofIndices",
        dataType: "constructor",
        index: 0,
        fields: [
          {
            title: "owner_index",
            $ref: "#/definitions/Int",
          },
          {
            title: "script_index",
            $ref: "#/definitions/Option<Int>",
          },
        ],
      },
    ],
  },
  "core_rules/PolicyCheck": {
    title: "PolicyCheck",
    anyOf: [
      {
        title: "Checked",
        dataType: "constructor",
        index: 0,
        fields: [
          {
            title: "registry_node_index",
            $ref: "#/definitions/Int",
          },
          {
            title: "config",
            $ref: "#/definitions/types~1ConfigRef",
          },
          {
            title: "owners_receiving_proofs",
            $ref: "#/definitions/List<core_rules~1ListProofs>",
          },
          {
            title: "owners_sending_proofs",
            $ref: "#/definitions/List<core_rules~1ListProofs>",
          },
          {
            title: "scripts_receiving_proofs",
            $ref: "#/definitions/List<core_rules~1ListProofs>",
          },
          {
            title: "scripts_sending_proofs",
            $ref: "#/definitions/List<core_rules~1ListProofs>",
          },
          {
            title: "inputs",
            $ref: "#/definitions/List<core_rules~1InputProofIndices>",
          },
          {
            title: "outputs",
            $ref: "#/definitions/List<core_rules~1OutputProofIndices>",
          },
        ],
      },
      {
        title: "Skipped",
        dataType: "constructor",
        index: 1,
        fields: [
          {
            title: "registry_node_index",
            $ref: "#/definitions/Int",
          },
        ],
      },
    ],
  },
  "core_rules/Window": {
    title: "Window",
    anyOf: [
      {
        title: "Window",
        dataType: "constructor",
        index: 0,
        fields: [
          {
            title: "from",
            $ref: "#/definitions/Option<Int>",
          },
          {
            title: "until",
            $ref: "#/definitions/Option<Int>",
          },
        ],
      },
    ],
  },
  "enforcement/EnforcementRedeemer": {
    title: "EnforcementRedeemer",
    anyOf: [
      {
        title: "EnforcementRedeemer",
        dataType: "constructor",
        index: 0,
        fields: [
          {
            title: "protocol_params_index",
            $ref: "#/definitions/Int",
          },
          {
            title: "third_party_redeemer_index",
            $ref: "#/definitions/Int",
          },
          {
            title: "config",
            $ref: "#/definitions/types~1ConfigRef",
          },
        ],
      },
    ],
  },
  "enforcement/EnforcementSettings": {
    title: "EnforcementSettings",
    anyOf: [
      {
        title: "EnforcementSettings",
        dataType: "constructor",
        index: 0,
        fields: [
          {
            title: "enforcer",
            $ref: "#/definitions/Option<cardano~1address~1Credential>",
          },
        ],
      },
    ],
  },
  "lists/HeadRef": {
    title: "HeadRef",
    anyOf: [
      {
        title: "HeadInInputs",
        dataType: "constructor",
        index: 0,
        fields: [],
      },
      {
        title: "HeadInReferenceInputs",
        dataType: "constructor",
        index: 1,
        fields: [
          {
            title: "index",
            $ref: "#/definitions/Int",
          },
        ],
      },
      {
        title: "HeadCreated",
        dataType: "constructor",
        index: 2,
        fields: [
          {
            title: "seed_index",
            $ref: "#/definitions/Int",
          },
        ],
      },
    ],
  },
  "lists/ListEdit": {
    title: "ListEdit",
    anyOf: [
      {
        title: "ListEdit",
        dataType: "constructor",
        index: 0,
        fields: [
          {
            title: "head",
            $ref: "#/definitions/lists~1HeadRef",
          },
          {
            title: "input_indices",
            description: "Indices into the list node inputs, in list key order.",
            $ref: "#/definitions/List<Int>",
          },
        ],
      },
    ],
  },
  "lists/ListRedeemer": {
    title: "ListRedeemer",
    anyOf: [
      {
        title: "ListRedeemer",
        dataType: "constructor",
        index: 0,
        fields: [
          {
            title: "lists",
            description: "Strictly ascending `list_id`.",
            $ref: "#/definitions/List<lists~1ListEdit>",
          },
        ],
      },
    ],
  },
  "minting_logic/MintingLogicRedeemer": {
    title: "MintingLogicRedeemer",
    anyOf: [
      {
        title: "MintingLogicRedeemer",
        dataType: "constructor",
        index: 0,
        fields: [
          {
            title: "registry_node",
            $ref: "#/definitions/minting_logic~1RegistryNodeRef",
          },
          {
            title: "config",
            $ref: "#/definitions/types~1ConfigRef",
          },
        ],
      },
    ],
  },
  "minting_logic/RegistryNodeRef": {
    title: "RegistryNodeRef",
    anyOf: [
      {
        title: "RegistryNodeInReferenceInputs",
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
        title: "RegistryNodeCreated",
        dataType: "constructor",
        index: 1,
        fields: [
          {
            title: "output_index",
            $ref: "#/definitions/Int",
          },
        ],
      },
      {
        title: "RegistryNodeUpdated",
        dataType: "constructor",
        index: 2,
        fields: [
          {
            title: "input_index",
            $ref: "#/definitions/Int",
          },
        ],
      },
    ],
  },
  "types/ConfigDatum": {
    title: "ConfigDatum",
    anyOf: [
      {
        title: "ConfigDatum",
        dataType: "constructor",
        index: 0,
        fields: [
          {
            title: "admin",
            $ref: "#/definitions/cardano~1address~1Credential",
          },
          {
            title: "minter",
            $ref: "#/definitions/Option<cardano~1address~1Credential>",
          },
          {
            title: "mint_rules_scripts",
            $ref: "#/definitions/List<aiken~1crypto~1ScriptHash>",
          },
          {
            title: "transfer_rules_scripts",
            $ref: "#/definitions/List<aiken~1crypto~1ScriptHash>",
          },
          {
            title: "settings",
            description:
              "Sorted by the hash of the script that reads each entry, strictly ascending.",
            $ref: "#/definitions/Pairs<aiken~1crypto~1ScriptHash,Data>",
          },
        ],
      },
    ],
  },
  "types/ConfigRef": {
    title: "ConfigRef",
    anyOf: [
      {
        title: "ConfigInReferenceInputs",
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
        title: "ConfigInInputs",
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
  "types/ListId": {
    title: "ListId",
    dataType: "bytes",
  },
  "types/ListNode": {
    title: "ListNode",
    anyOf: [
      {
        title: "ListHead",
        dataType: "constructor",
        index: 0,
        fields: [
          {
            title: "list_id",
            $ref: "#/definitions/types~1ListId",
          },
          {
            title: "curator",
            $ref: "#/definitions/cardano~1address~1Credential",
          },
          {
            title: "next",
            $ref: "#/definitions/ByteArray",
          },
        ],
      },
      {
        title: "ListEntry",
        dataType: "constructor",
        index: 1,
        fields: [
          {
            title: "list_id",
            $ref: "#/definitions/types~1ListId",
          },
          {
            title: "key",
            $ref: "#/definitions/ByteArray",
          },
          {
            title: "member",
            $ref: "#/definitions/cardano~1address~1Credential",
          },
          {
            title: "next",
            $ref: "#/definitions/ByteArray",
          },
          {
            title: "expires_at",
            $ref: "#/definitions/Option<Int>",
          },
          {
            title: "tags",
            $ref: "#/definitions/List<ByteArray>",
          },
        ],
      },
    ],
  },
  "wayup/Payout": {
    title: "Payout",
    anyOf: [
      {
        title: "LovelacePayout",
        dataType: "constructor",
        index: 0,
        fields: [
          {
            title: "address",
            $ref: "#/definitions/cardano~1address~1Address",
          },
          {
            title: "lovelace",
            $ref: "#/definitions/Int",
          },
        ],
      },
      {
        title: "AssetsPayout",
        dataType: "constructor",
        index: 1,
        fields: [
          {
            title: "address",
            $ref: "#/definitions/cardano~1address~1Address",
          },
          {
            title: "lovelace",
            $ref: "#/definitions/Int",
          },
          {
            title: "assets",
            $ref: "#/definitions/Pairs<cardano~1assets~1PolicyId,wayup~1PolicyRequest>",
          },
        ],
      },
      {
        title: "ProgrammableAssetsPayout",
        dataType: "constructor",
        index: 2,
        fields: [
          {
            title: "address",
            $ref: "#/definitions/cardano~1address~1Address",
          },
          {
            title: "lovelace",
            $ref: "#/definitions/Int",
          },
          {
            title: "assets",
            $ref: "#/definitions/Pairs<cardano~1assets~1PolicyId,wayup~1PolicyRequest>",
          },
        ],
      },
    ],
  },
  "wayup/PolicyRequest": {
    title: "PolicyRequest",
    anyOf: [
      {
        title: "PolicyRequest",
        dataType: "constructor",
        index: 0,
        fields: [
          {
            title: "any_asset_quantity",
            $ref: "#/definitions/Int",
          },
          {
            title: "specific_assets",
            $ref: "#/definitions/Pairs<cardano~1assets~1AssetName,Int>",
          },
        ],
      },
    ],
  },
  "wayup/SwapAction": {
    title: "SwapAction",
    anyOf: [
      {
        title: "Accept",
        dataType: "constructor",
        index: 0,
        fields: [],
      },
      {
        title: "Cancel",
        dataType: "constructor",
        index: 1,
        fields: [],
      },
    ],
  },
  "wayup/SwapDatum": {
    title: "SwapDatum",
    anyOf: [
      {
        title: "SwapDatum",
        dataType: "constructor",
        index: 0,
        fields: [
          {
            title: "owner",
            $ref: "#/definitions/cardano~1address~1Credential",
          },
          {
            title: "payouts",
            $ref: "#/definitions/List<wayup~1Payout>",
          },
        ],
      },
    ],
  },
  "wayup/SwapRedeemer": {
    title: "SwapRedeemer",
    anyOf: [
      {
        title: "SwapRedeemer",
        dataType: "constructor",
        index: 0,
        fields: [
          {
            title: "payout_block_start_index",
            $ref: "#/definitions/Int",
          },
          {
            title: "swap_actions",
            $ref: "#/definitions/List<wayup~1SwapAction>",
          },
        ],
      },
    ],
  },
} satisfies Definitions;
