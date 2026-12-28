import { serializeData } from "@ada-anvil/plutus-data";
import {
  type Network,
  type OutputRef,
  type ParsedCredential,
  getCredentialDatum,
  parseOutputRef,
} from "@ada-anvil/utils";
import { unwrap } from "trynot";
import { describe, expect, it, vi } from "vitest";
import { type CoreRulesUtxo, buildCoreRulesRedeemers } from "../src/core-rules-redeemers";
import {
  type CoreRulesSettings,
  serializeCoreRulesSettingsDatum,
} from "../src/core-rules-settings";
import type { DataProvider, WithOutputRef } from "../src/data-provider";
import { type ListNode, getListEntryKey, getListNodeKey, listSentinel } from "../src/list";
import type { RegistryNode } from "../src/registry-node";
import { RejectionError } from "../src/rejection-error";
import { substdDefinitions } from "../src/substd-definitions";
import type { TokenConfig } from "../src/token-config";

const network: Network = "preprod";
const now = 1_750_000_000_000;

const coreRulesHash = "c0".repeat(28);
const policyId = "aa".repeat(28);
const otherPolicyId = "bb".repeat(28);
const unregisteredPolicyId = "cc".repeat(28);
const transferRulesScript = "d0".repeat(28);
const mintRulesScript = "d1".repeat(28);
const kycListId = "11".repeat(28);
const otherKycListId = "12".repeat(28);
const freezeListId = "13".repeat(28);

const alice: ParsedCredential = { type: "key", hash: "a1".repeat(28) };
const bob: ParsedCredential = { type: "key", hash: "b1".repeat(28) };
const swap: ParsedCredential = { type: "script", hash: "5a".repeat(28) };
const vault: ParsedCredential = { type: "script", hash: "7a".repeat(28) };
const minter: ParsedCredential = { type: "key", hash: "e1".repeat(28) };

const configRef: OutputRef = `${"03".repeat(32)}#0`;

function buildRegistryNode(input: { key: string; next: string; transferLogicHash: string }) {
  return {
    outputRef: `${input.key.slice(0, 2).repeat(32)}#0` as OutputRef,
    key: input.key,
    next: input.next,
    mintingLogicScript: { type: "script", hash: "31".repeat(28) },
    transferLogicScript: { type: "script", hash: input.transferLogicHash },
    thirdPartyLogicScript: { type: "script", hash: "32".repeat(28) },
    unfrackingLogicScript: { type: "key", hash: "" },
    globalStateCs: "",
  } satisfies WithOutputRef<RegistryNode>;
}

const registryNode = buildRegistryNode({
  key: policyId,
  next: otherPolicyId,
  transferLogicHash: coreRulesHash,
});
const otherRegistryNode = buildRegistryNode({
  key: otherPolicyId,
  next: "ff".repeat(28),
  transferLogicHash: "e0".repeat(28),
});

const anyoneSettings: CoreRulesSettings = {
  paused: false,
  ownersReceiving: { allow: "anyone", deny: [] },
  ownersSending: { allow: "anyone", deny: [] },
  scriptsReceiving: { allow: "anyone", deny: [] },
  scriptsSending: { allow: "anyone", deny: [] },
};

function buildListEntry(input: { listId: string; member: ParsedCredential; expiresAt?: number }) {
  const key = unwrap(getListEntryKey({ listId: input.listId, member: input.member }, { network }));
  return {
    outputRef: `${key.slice(0, 64).padEnd(64, "0")}#0` as OutputRef,
    listId: input.listId,
    key,
    member: input.member,
    next: listSentinel,
    expiresAt: input.expiresAt,
    tags: [],
  };
}

function buildListHead(listId: string) {
  return {
    outputRef: `${listId.padEnd(64, "0")}#0` as OutputRef,
    listId,
    curator: alice,
    next: listSentinel,
  };
}

function buildTokenConfig(input: {
  settings: CoreRulesSettings;
  tokenConfig?: Partial<TokenConfig>;
}) {
  return {
    outputRef: configRef,
    admin: alice,
    mintRulesScripts: [],
    transferRulesScripts: [transferRulesScript],
    settings: [
      [coreRulesHash, unwrap(serializeCoreRulesSettingsDatum(input.settings, { network }))],
    ] as [string, string][],
    ...input.tokenConfig,
  } satisfies WithOutputRef<TokenConfig>;
}

function createDataProvider(input: { listNodes?: WithOutputRef<ListNode>[] }) {
  return {
    fetchListNodesAtOrBelow: vi.fn(
      async (queries: Parameters<DataProvider["fetchListNodesAtOrBelow"]>[0]) =>
        queries.map((query) => {
          let listNodeAtOrBelow: WithOutputRef<ListNode> | undefined;
          for (const listNode of input.listNodes ?? []) {
            const listNodeKey = getListNodeKey(listNode);
            if (listNode.listId !== query.listId || listNodeKey > query.key) continue;
            if (!listNodeAtOrBelow || listNodeKey > getListNodeKey(listNodeAtOrBelow)) {
              listNodeAtOrBelow = listNode;
            }
          }
          return listNodeAtOrBelow;
        }),
    ),
  } satisfies Pick<DataProvider, "fetchListNodesAtOrBelow">;
}

function buildCustodianDatumHex(owner: ParsedCredential): string {
  const datum = serializeData(
    { owner: getCredentialDatum(owner) },
    {
      dataType: "constructor",
      index: 0,
      fields: [{ title: "owner", $ref: "#/definitions/cardano~1address~1Credential" }],
    },
    { definitions: substdDefinitions, network },
  );
  if (datum instanceof Error) throw datum;
  return datum.to_hex();
}

function buildUtxo(input: { stakeCredential: ParsedCredential; datumHex?: string; unit?: string }) {
  return {
    stakeCredential: input.stakeCredential,
    datumHex: input.datumHex,
    units: new Map([[input.unit ?? `${policyId}01`, 1n]]),
  } satisfies CoreRulesUtxo;
}

type BuildArgsInput = {
  settings: CoreRulesSettings;
  listNodes?: WithOutputRef<ListNode>[];
  tokenConfig?: Partial<TokenConfig>;
  registryNodeByPolicyId?: Map<string, WithOutputRef<RegistryNode>>;
  inputs?: CoreRulesUtxo[];
  outputs?: CoreRulesUtxo[];
  mintedUnits?: Map<string, bigint>;
};

function buildArgs(input: BuildArgsInput): Parameters<typeof buildCoreRulesRedeemers> {
  return [
    {
      registryNodeByPolicyId: input.registryNodeByPolicyId ?? new Map([[policyId, registryNode]]),
      tokenConfigByPolicyId: new Map([[policyId, buildTokenConfig(input)]]),
      inputs: input.inputs ?? [buildUtxo({ stakeCredential: alice })],
      outputs: input.outputs ?? [buildUtxo({ stakeCredential: bob })],
      mintedUnits: input.mintedUnits ?? new Map(),
      now,
    },
    {
      dataProvider: createDataProvider(input),
      network,
      deployment: { coreRules: { hash: coreRulesHash } },
    },
  ];
}

function getReferenceInputIndex(outputRef: OutputRef) {
  return { $index: { referenceInput: parseOutputRef(outputRef) } };
}

async function getRejectionCode(build: Promise<unknown>) {
  const result = await build;
  if (result instanceof RejectionError) return result.code;
  return undefined;
}

describe("buildCoreRulesRedeemers", () => {
  it("should check core rules policies and skip the others, in policy order", async () => {
    const result = await unwrap(
      buildCoreRulesRedeemers(
        ...buildArgs({
          settings: anyoneSettings,
          registryNodeByPolicyId: new Map([
            [unregisteredPolicyId, otherRegistryNode],
            [otherPolicyId, otherRegistryNode],
            [policyId, registryNode],
          ]),
        }),
      ),
    );

    const skipped = {
      __variant: "Skipped",
      __data: { registryNodeIndex: getReferenceInputIndex(otherRegistryNode.outputRef) },
    };
    expect(result).toEqual({
      coreRulesRedeemer: {
        policies: [
          {
            __variant: "Checked",
            __data: {
              registryNodeIndex: getReferenceInputIndex(registryNode.outputRef),
              config: {
                __variant: "ConfigInReferenceInputs",
                __data: { index: getReferenceInputIndex(configRef) },
              },
              ownersReceivingProofs: [{ credential: getCredentialDatum(bob), denyProofs: [] }],
              ownersSendingProofs: [{ credential: getCredentialDatum(alice), denyProofs: [] }],
              scriptsReceivingProofs: [],
              scriptsSendingProofs: [],
              inputs: [{ ownerIndex: 0, scriptIndex: undefined }],
              outputs: [{ ownerIndex: 0, scriptIndex: undefined }],
            },
          },
          skipped,
          skipped,
        ],
      },
      mintingLogicScripts: [],
      authorizingOwners: [],
      minters: [],
      transferRulesScripts: [transferRulesScript],
      mintRulesScripts: [],
    });
  });

  it("should prove custodian owners and holding scripts, and require recorded owners to authorize", async () => {
    const result = await unwrap(
      buildCoreRulesRedeemers(
        ...buildArgs({
          settings: anyoneSettings,
          inputs: [
            buildUtxo({ stakeCredential: swap, datumHex: buildCustodianDatumHex(alice) }),
            buildUtxo({
              stakeCredential: swap,
              datumHex: buildCustodianDatumHex(alice),
              unit: `${policyId}02`,
            }),
          ],
          outputs: [buildUtxo({ stakeCredential: vault, datumHex: buildCustodianDatumHex(bob) })],
        }),
      ),
    );

    expect(result.coreRulesRedeemer.policies[0].__data).toMatchObject({
      ownersSendingProofs: [{ credential: getCredentialDatum(alice) }],
      scriptsSendingProofs: [{ credential: getCredentialDatum(swap) }],
      ownersReceivingProofs: [{ credential: getCredentialDatum(bob) }],
      scriptsReceivingProofs: [{ credential: getCredentialDatum(vault) }],
      inputs: [
        { ownerIndex: 0, scriptIndex: 0 },
        { ownerIndex: 0, scriptIndex: 0 },
      ],
      outputs: [{ ownerIndex: 0, scriptIndex: 0 }],
    });
    expect(result.authorizingOwners).toEqual([bob]);
  });

  it("should fail when a spent policy is paused", async () => {
    const code = await getRejectionCode(
      buildCoreRulesRedeemers(...buildArgs({ settings: { ...anyoneSettings, paused: true } })),
    );
    expect(code).toBe("paused");
  });

  it.each([
    { lock: { until: now - 1000 }, expected: { minValidFrom: now - 1000 } },
    { lock: { from: now + 1000 }, expected: { maxValidUntil: now + 1000 } },
    { lock: { from: now - 1000, until: now + 1000 }, expected: "locked" as const },
  ])("should keep the validity range outside the lock $lock", async ({ lock, expected }) => {
    const build = buildCoreRulesRedeemers(...buildArgs({ settings: { ...anyoneSettings, lock } }));
    if (expected === "locked") {
      expect(await getRejectionCode(build)).toBe("locked");
    } else {
      expect(await build).toMatchObject(expected);
    }
  });

  it("should prove denylists with the previous list node or an expired entry", async () => {
    const freezeHead = buildListHead(freezeListId);
    const expiredEntry = buildListEntry({
      listId: freezeListId,
      member: alice,
      expiresAt: now - 5000,
    });
    const deny = { allow: "anyone" as const, deny: [freezeListId] };
    const result = await unwrap(
      buildCoreRulesRedeemers(
        ...buildArgs({
          settings: { ...anyoneSettings, ownersReceiving: deny, ownersSending: deny },
          listNodes: [freezeHead, expiredEntry],
        }),
      ),
    );

    expect(result.coreRulesRedeemer.policies[0].__data).toMatchObject({
      ownersReceivingProofs: [{ denyProofs: [getReferenceInputIndex(expiredEntry.outputRef)] }],
      ownersSendingProofs: [{ denyProofs: [getReferenceInputIndex(expiredEntry.outputRef)] }],
    });
    expect(result.minValidFrom).toBe(now - 5000);
  });

  it("should fail on an unexpired denylist entry", async () => {
    const code = await getRejectionCode(
      buildCoreRulesRedeemers(
        ...buildArgs({
          settings: {
            ...anyoneSettings,
            ownersReceiving: { allow: "anyone", deny: [freezeListId] },
          },
          listNodes: [
            buildListHead(freezeListId),
            buildListEntry({ listId: freezeListId, member: bob }),
          ],
        }),
      ),
    );
    expect(code).toBe("receiver_denied");
  });

  it("should pick the allowlist entry that expires last and bound the upper bound with it", async () => {
    const longEntry = buildListEntry({
      listId: otherKycListId,
      member: bob,
      expiresAt: now + 3_600_000,
    });
    const allow = { allow: [kycListId, otherKycListId], deny: [] };
    const result = await unwrap(
      buildCoreRulesRedeemers(
        ...buildArgs({
          settings: { ...anyoneSettings, ownersReceiving: allow, scriptsReceiving: allow },
          listNodes: [
            buildListHead(kycListId),
            buildListEntry({ listId: kycListId, member: bob, expiresAt: now + 60_000 }),
            buildListHead(otherKycListId),
            longEntry,
          ],
        }),
      ),
    );

    expect(result.coreRulesRedeemer.policies[0].__data).toMatchObject({
      ownersReceivingProofs: [{ allowProof: getReferenceInputIndex(longEntry.outputRef) }],
    });
    expect(result.maxValidUntil).toBe(now + 3_600_000);
  });

  it.each([
    { expiresAt: now - 1, code: "receiver_allow_expired" },
    { expiresAt: undefined, code: "receiver_not_allowed" },
  ])("should fail with $code without an unexpired allowlist entry", async ({ expiresAt, code }) => {
    const allow = { allow: [kycListId], deny: [] };
    const listNodes: WithOutputRef<ListNode>[] = [buildListHead(kycListId)];
    if (expiresAt) listNodes.push(buildListEntry({ listId: kycListId, member: bob, expiresAt }));
    const rejectionCode = await getRejectionCode(
      buildCoreRulesRedeemers(
        ...buildArgs({
          settings: { ...anyoneSettings, ownersReceiving: allow, scriptsReceiving: allow },
          listNodes,
        }),
      ),
    );
    expect(rejectionCode).toBe(code);
  });

  it("should prove the receivers of a mint, require the minter and the mint rules, and not the owners they record", async () => {
    const result = await unwrap(
      buildCoreRulesRedeemers(
        ...buildArgs({
          settings: anyoneSettings,
          tokenConfig: { minter, mintRulesScripts: [mintRulesScript] },
          inputs: [],
          outputs: [buildUtxo({ stakeCredential: vault, datumHex: buildCustodianDatumHex(bob) })],
          mintedUnits: new Map([[`${policyId}01`, 1n]]),
        }),
      ),
    );

    const config = {
      __variant: "ConfigInReferenceInputs",
      __data: { index: getReferenceInputIndex(configRef) },
    };
    expect(result.coreRulesRedeemer.policies[0].__data).toMatchObject({
      config,
      ownersReceivingProofs: [{ credential: getCredentialDatum(bob) }],
      ownersSendingProofs: [],
      scriptsReceivingProofs: [{ credential: getCredentialDatum(vault) }],
      inputs: [],
      outputs: [{ ownerIndex: 0, scriptIndex: 0 }],
    });
    expect(result).toMatchObject({
      mintingLogicScripts: [
        {
          hash: registryNode.mintingLogicScript.hash,
          redeemer: {
            registryNode: {
              __variant: "RegistryNodeInReferenceInputs",
              __data: { index: getReferenceInputIndex(registryNode.outputRef) },
            },
            config,
          },
        },
      ],
      authorizingOwners: [],
      minters: [minter],
      transferRulesScripts: [],
      mintRulesScripts: [mintRulesScript],
    });
  });

  it("should require the minter and the transfer rules on a burn, and not the mint rules", async () => {
    const result = await unwrap(
      buildCoreRulesRedeemers(
        ...buildArgs({
          settings: anyoneSettings,
          tokenConfig: { minter, mintRulesScripts: [mintRulesScript] },
          outputs: [],
          mintedUnits: new Map([[`${policyId}01`, -1n]]),
        }),
      ),
    );

    expect(result.mintingLogicScripts).toHaveLength(1);
    expect(result.minters).toEqual([minter]);
    expect(result.transferRulesScripts).toEqual([transferRulesScript]);
    expect(result.mintRulesScripts).toEqual([]);
  });

  it("should fail when a mint receiver is not allowed", async () => {
    const allow = { allow: [kycListId], deny: [] };
    const code = await getRejectionCode(
      buildCoreRulesRedeemers(
        ...buildArgs({
          settings: { ...anyoneSettings, ownersReceiving: allow, scriptsReceiving: allow },
          listNodes: [buildListHead(kycListId)],
          tokenConfig: { minter },
          inputs: [],
          mintedUnits: new Map([[`${policyId}01`, 1n]]),
        }),
      ),
    );
    expect(code).toBe("receiver_not_allowed");
  });

  it.each([
    {
      name: "a mint without minter",
      tokenConfig: {},
      outputs: undefined,
      mintedUnits: new Map([[`${policyId}01`, 1n]]),
      code: "minter_missing",
    },
    {
      name: "a burn without minter",
      tokenConfig: {},
      outputs: [],
      mintedUnits: new Map([[`${policyId}01`, -1n]]),
      code: "minter_missing",
    },
    {
      name: "a mint by the transfer logic",
      tokenConfig: { minter: registryNode.transferLogicScript },
      outputs: undefined,
      mintedUnits: new Map([[`${policyId}01`, 1n]]),
      code: "minter_invalid",
    },
    {
      name: "a mint by the third-party logic",
      tokenConfig: { minter: registryNode.thirdPartyLogicScript },
      outputs: undefined,
      mintedUnits: new Map([[`${policyId}01`, 1n]]),
      code: "minter_invalid",
    },
    {
      name: "an output held by the minting logic",
      tokenConfig: { minter },
      outputs: [buildUtxo({ stakeCredential: registryNode.mintingLogicScript })],
      mintedUnits: new Map([[`${policyId}01`, 1n]]),
      code: "receiving_script_invalid",
    },
  ])("should fail with $code on $name", async ({ tokenConfig, outputs, mintedUnits, code }) => {
    const rejectionCode = await getRejectionCode(
      buildCoreRulesRedeemers(
        ...buildArgs({ settings: anyoneSettings, tokenConfig, inputs: [], outputs, mintedUnits }),
      ),
    );
    expect(rejectionCode).toBe(code);
  });

  it("should refuse a mint of CIP-68 reference assets", async () => {
    const build = buildCoreRulesRedeemers(
      ...buildArgs({
        settings: anyoneSettings,
        tokenConfig: { minter },
        inputs: [],
        mintedUnits: new Map([[`${policyId}000643b001`, 1n]]),
      }),
    );
    await expect(unwrap(build)).rejects.toThrow("CIP-68 reference assets");
  });
});
