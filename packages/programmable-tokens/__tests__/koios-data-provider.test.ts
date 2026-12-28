import type { Network, OutputRef } from "@ada-anvil/utils";
import { unwrap } from "trynot";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createKoiosDataProvider } from "../src/koios-data-provider";
import { serializeRegistryNodeDatum } from "../src/registry-node";
import { serializeTokenConfigDatum } from "../src/token-config";

const network: Network = "preprod";
const baseUrl = "https://koios.test/api/v1";
const deployment = {
  registry: { hash: "a0".repeat(28) },
  lists: { hash: "a1".repeat(28) },
  config: { hash: "a2".repeat(28) },
};

const policyId = "aa".repeat(28);
const mintingLogicHash = "31".repeat(28);

const registryNode = {
  key: policyId,
  next: "ff".repeat(28),
  mintingLogicScript: { type: "script" as const, hash: mintingLogicHash },
  transferLogicScript: { type: "script" as const, hash: "c0".repeat(28) },
  thirdPartyLogicScript: { type: "script" as const, hash: "e0".repeat(28) },
  unfrackingLogicScript: { type: "key" as const, hash: "" },
  globalStateCs: "",
};

function buildKoiosUtxo(input: {
  txHashByte: string;
  paymentCred?: string;
  inlineDatum?: string;
  assets?: { policyId: string; assetName: string }[];
  isSpent?: boolean;
}) {
  return {
    tx_hash: input.txHashByte.repeat(32),
    tx_index: 0,
    address: "addr_test1",
    value: "2000000",
    payment_cred: input.paymentCred ?? null,
    datum_hash: null,
    inline_datum: input.inlineDatum ? { bytes: input.inlineDatum } : null,
    reference_script: null,
    asset_list: (input.assets ?? []).map((asset) => ({
      policy_id: asset.policyId,
      asset_name: asset.assetName,
      quantity: "1",
    })),
    is_spent: input.isSpent ?? false,
  };
}

function stubFetch(responseByPath: Record<string, unknown>) {
  const fetchMock = vi.fn(async (url: URL) => {
    const path = url.pathname.split("/").at(-1) ?? "";
    if (!(path in responseByPath)) return new Response("not found", { status: 404 });
    return new Response(JSON.stringify(responseByPath[path]), { status: 200 });
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function getRequest(fetchMock: ReturnType<typeof stubFetch>, callIndex = 0) {
  const call = fetchMock.mock.calls[callIndex] as unknown as [URL, RequestInit];
  return { url: call[0], body: JSON.parse(String(call[1].body)), headers: call[1].headers };
}

const provider = createKoiosDataProvider({ baseUrl, apiKey: "secret" }, { network, deployment });

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("createKoiosDataProvider", () => {
  it("should fetch the greatest registry node at or below the key", async () => {
    const datum = unwrap(serializeRegistryNodeDatum(registryNode, { network }));
    const fetchMock = stubFetch({
      credential_utxos: [
        buildKoiosUtxo({
          txHashByte: "0e",
          inlineDatum: datum,
          assets: [{ policyId: deployment.registry.hash, assetName: policyId }],
        }),
      ],
    });

    const [node] = await provider.fetchRegistryNodesAtOrBelow([{ key: policyId }]);

    expect(node).toStrictEqual({ ...registryNode, outputRef: `${"0e".repeat(32)}#0` });
    const request = getRequest(fetchMock);
    expect(request.url.searchParams.get("inline_datum->value->fields->0->>bytes")).toBe(
      `lte.${policyId}`,
    );
    expect(request.url.searchParams.get("order")).toBe(
      "inline_datum->value->fields->0->>bytes.desc",
    );
    expect(request.body).toStrictEqual({
      _payment_credentials: [deployment.registry.hash],
      _extended: true,
    });
    expect(request.headers).toMatchObject({ authorization: "Bearer secret" });
  });

  it("should query a list node with the head as fallback", async () => {
    const fetchMock = stubFetch({ credential_utxos: [] });
    const listId = "11".repeat(28);

    expect(
      await provider.fetchListNodesAtOrBelow([{ listId, key: "22".repeat(28) }]),
    ).toStrictEqual([undefined]);

    const request = getRequest(fetchMock);
    expect(request.url.searchParams.get("inline_datum->value->fields->0->>bytes")).toBe(
      `eq.${listId}`,
    );
    expect(request.url.searchParams.get("or")).toBe(
      `(inline_datum->value->>constructor.eq.0,inline_datum->value->fields->1->>bytes.lte.${"22".repeat(28)})`,
    );
  });

  it("should fetch the token configs in one request and keep the UTxOs at the config address", async () => {
    const tokenConfig = {
      admin: { type: "key" as const, hash: "a9".repeat(28) },
      mintRulesScripts: [],
      transferRulesScripts: [],
      settings: [] as [string, string][],
    };
    const datum = unwrap(serializeTokenConfigDatum(tokenConfig, { network }));
    const configNft = { policyId: mintingLogicHash, assetName: "" };
    const fetchMock = stubFetch({
      asset_utxos: [
        buildKoiosUtxo({ txHashByte: "01", inlineDatum: datum, assets: [configNft] }),
        buildKoiosUtxo({
          txHashByte: "02",
          paymentCred: deployment.config.hash,
          inlineDatum: datum,
          assets: [configNft],
        }),
      ],
    });

    const otherNode = {
      ...registryNode,
      mintingLogicScript: { type: "script" as const, hash: "32".repeat(28) },
    };
    const configs = await provider.fetchTokenConfigs([
      { registryNode },
      { registryNode: otherNode },
    ]);

    expect(configs).toStrictEqual([
      { ...tokenConfig, minter: undefined, outputRef: `${"02".repeat(32)}#0` },
      undefined,
    ]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(getRequest(fetchMock).body._asset_list).toStrictEqual([
      [mintingLogicHash, ""],
      ["32".repeat(28), ""],
    ]);
  });

  it("should filter the address UTxOs on the unit and keep the quantity of the unit", async () => {
    const fetchMock = stubFetch({
      address_utxos: [
        buildKoiosUtxo({
          txHashByte: "01",
          assets: [
            { policyId, assetName: "01" },
            { policyId, assetName: "" },
          ],
        }),
        buildKoiosUtxo({
          txHashByte: "02",
          assets: [{ policyId, assetName: "01" }],
          isSpent: true,
        }),
      ],
    });

    const holdingsByQuery = await provider.fetchProgrammableHoldings([
      { address: "addr_test1", unit: `${policyId}01` },
      { address: "addr_test1", unit: policyId },
    ]);

    expect(holdingsByQuery).toStrictEqual([
      [{ outputRef: `${"01".repeat(32)}#0`, quantity: 1n }],
      [{ outputRef: `${"01".repeat(32)}#0`, quantity: 1n }],
    ]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(getRequest(fetchMock, 0).url.searchParams.get("asset_list")).toBe(
      `cs.[{"policy_id":"${policyId}","asset_name":"01"}]`,
    );
    expect(getRequest(fetchMock, 1).url.searchParams.get("asset_list")).toBe(
      `cs.[{"policy_id":"${policyId}"}]`,
    );
  });

  it("should read the unspent UTxOs by output reference, in query order", async () => {
    const fetchMock = stubFetch({
      utxo_info: [
        buildKoiosUtxo({ txHashByte: "02", isSpent: true }),
        buildKoiosUtxo({ txHashByte: "01", assets: [{ policyId, assetName: "01" }] }),
      ],
    });

    const utxos = await provider.fetchUtxos([
      { outputRef: `${"01".repeat(32)}#0` },
      { outputRef: `${"02".repeat(32)}#0` },
      { outputRef: `${"03".repeat(32)}#0` },
    ]);

    expect(utxos).toStrictEqual([
      {
        outputRef: `${"01".repeat(32)}#0`,
        address: "addr_test1",
        value: { lovelace: 2_000_000n, assets: [{ policyId, assetName: "01", quantity: 1n }] },
        inlineDatum: undefined,
        dataHash: undefined,
        script: undefined,
      },
      undefined,
      undefined,
    ]);
    expect(getRequest(fetchMock).body._utxo_refs).toStrictEqual([
      `${"01".repeat(32)}#0`,
      `${"02".repeat(32)}#0`,
      `${"03".repeat(32)}#0`,
    ]);
  });

  it("should give the unspent reference UTxO of the creation tx, else the code", async () => {
    const referencedHash = "c0".repeat(28);
    const spentHash = "c1".repeat(28);
    const creationTxHash = "0c".repeat(32);
    const referenceRef: OutputRef = `${creationTxHash}#0`;
    stubFetch({
      script_info: [
        { script_hash: referencedHash, creation_tx_hash: creationTxHash, bytes: "4e01" },
        { script_hash: spentHash, creation_tx_hash: creationTxHash, bytes: "4e02" },
      ],
      tx_info: [
        {
          tx_hash: creationTxHash,
          outputs: [
            { tx_hash: creationTxHash, tx_index: 0, reference_script: { hash: referencedHash } },
            { tx_hash: creationTxHash, tx_index: 1, reference_script: { hash: spentHash } },
          ],
        },
      ],
      utxo_info: [
        { ...buildKoiosUtxo({ txHashByte: "0c" }), tx_index: 0 },
        { ...buildKoiosUtxo({ txHashByte: "0c", isSpent: true }), tx_index: 1 },
      ],
    });

    expect(
      await provider.fetchScripts([
        { hash: referencedHash },
        { hash: spentHash },
        { hash: "c2".repeat(28) },
      ]),
    ).toStrictEqual([{ ref: referenceRef }, { code: "4e02" }, undefined]);
  });

  it("should fail on a failed request", async () => {
    stubFetch({});

    await expect(
      provider.fetchProgrammableHoldings([{ address: "addr_test1", unit: `${policyId}01` }]),
    ).rejects.toThrow("Koios address_utxos failed with status 404");
  });
});
