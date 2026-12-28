import type { Utxo } from "@ada-anvil/csl";
import {
  type Network,
  type OutputRef,
  type ParsedScript,
  parseUnit,
  stringToPlutusVersion,
} from "@ada-anvil/utils";
import { type Result, unwrap } from "trynot";
import { z } from "zod";
import type {
  DataProvider,
  ProgrammableHolding,
  ScriptSource,
  WithOutputRef,
} from "./data-provider";
import { type DeploymentCtx, getDeployment } from "./deployment";
import { parseListNodeDatum } from "./list";
import { parseRegistryNodeDatum } from "./registry-node";
import { type TokenConfig, parseTokenConfigDatum } from "./token-config";

// Default `max-rows` of a Koios server, which truncates a longer response without an error
const KOIOS_MAX_ROWS = 1000;

export type CreateKoiosDataProviderInput = {
  /** For example `https://preprod.koios.rest/api/v1` */
  baseUrl: string;
  apiKey?: string;
};

type KoiosCtx = { koios: CreateKoiosDataProviderInput; network: Network };

const koiosUtxoSchema = z.object({
  tx_hash: z.string(),
  tx_index: z.number(),
  address: z.string(),
  value: z.string(),
  payment_cred: z.string().nullable(),
  datum_hash: z.string().nullable(),
  inline_datum: z.object({ bytes: z.string() }).nullable(),
  reference_script: z
    .object({ hash: z.string(), type: z.string(), bytes: z.string().nullable() })
    .nullable(),
  asset_list: z
    .array(
      z.object({
        policy_id: z.string(),
        asset_name: z.string().nullable(),
        quantity: z.string(),
      }),
    )
    .nullable(),
  is_spent: z.boolean().optional(),
});
type KoiosUtxo = z.infer<typeof koiosUtxoSchema>;

const koiosScriptInfoSchema = z.object({
  script_hash: z.string(),
  creation_tx_hash: z.string(),
  bytes: z.string().nullable(),
});

const koiosTxInfoSchema = z.object({
  tx_hash: z.string(),
  outputs: z.array(
    z.object({
      tx_hash: z.string(),
      tx_index: z.number(),
      reference_script: z.object({ hash: z.string() }).nullable(),
    }),
  ),
});

/**
 * A data provider that reads the chain from Koios, on the global `fetch`
 * @warn Koios finds a reference UTxO only in the transaction that created the script
 */
export function createKoiosDataProvider(
  input: CreateKoiosDataProviderInput,
  ctx: DeploymentCtx<"registry" | "lists" | "config">,
): DataProvider {
  const koiosCtx = { koios: input, network: ctx.network };
  return {
    fetchRegistryNodesAtOrBelow: (queries) =>
      Promise.all(
        queries.map((query) =>
          fetchKoiosNode(
            {
              scriptHash: getDeployment(ctx).registry.hash,
              searchParams: {
                "inline_datum->value->fields->0->>bytes": `lte.${query.key}`,
                order: "inline_datum->value->fields->0->>bytes.desc",
              },
              parseDatum: parseRegistryNodeDatum,
            },
            koiosCtx,
          ),
        ),
      ),
    fetchListNodesAtOrBelow: (queries) =>
      Promise.all(
        queries.map((query) =>
          fetchKoiosNode(
            {
              scriptHash: getDeployment(ctx).lists.hash,
              // A head has no key, so it sorts last and answers when no entry is at or below the key
              searchParams: {
                "inline_datum->value->fields->0->>bytes": `eq.${query.listId}`,
                or: `(inline_datum->value->>constructor.eq.0,inline_datum->value->fields->1->>bytes.lte.${query.key})`,
                order: "inline_datum->value->fields->1->>bytes.desc.nullslast",
              },
              parseDatum: parseListNodeDatum,
            },
            koiosCtx,
          ),
        ),
      ),
    fetchTokenConfigs: (queries) =>
      fetchKoiosTokenConfigs(queries, { ...koiosCtx, configHash: getDeployment(ctx).config.hash }),
    fetchProgrammableHoldings: (queries) => fetchKoiosProgrammableHoldings(queries, koiosCtx),
    fetchUtxos: (queries) => fetchKoiosUtxos(queries, koiosCtx),
    fetchScripts: (queries) => fetchKoiosScripts(queries, koiosCtx),
  };
}

type FetchKoiosNodeInput<T> = {
  /** Payment credential of the node UTxOs and policy id of their NFTs */
  scriptHash: string;
  searchParams: Record<string, string>;
  parseDatum: (datumHex: string, ctx: { network: Network }) => Result<T>;
};

async function fetchKoiosNode<T>(
  input: FetchKoiosNodeInput<T>,
  ctx: KoiosCtx,
): Promise<WithOutputRef<T> | undefined> {
  const [utxo] = await postKoios(
    {
      path: "credential_utxos",
      searchParams: {
        ...input.searchParams,
        asset_list: `cs.[{"policy_id":"${input.scriptHash}"}]`,
        limit: "1",
      },
      body: { _payment_credentials: [input.scriptHash], _extended: true },
      schema: z.array(koiosUtxoSchema),
    },
    ctx,
  );
  if (!utxo) return undefined;

  const outputRef = getKoiosOutputRef(utxo);
  if (!utxo.inline_datum) throw new Error(`Node ${outputRef} has no inline datum`);
  return { ...unwrap(input.parseDatum(utxo.inline_datum.bytes, ctx)), outputRef };
}

async function fetchKoiosTokenConfigs(
  queries: Parameters<DataProvider["fetchTokenConfigs"]>[0],
  ctx: KoiosCtx & { configHash: string },
): Promise<(WithOutputRef<TokenConfig> | undefined)[]> {
  if (!queries.length) return [];
  const utxos = await postKoios(
    {
      path: "asset_utxos",
      body: {
        _asset_list: queries.map((query) => [query.registryNode.mintingLogicScript.hash, ""]),
        _extended: true,
      },
      schema: z.array(koiosUtxoSchema),
    },
    ctx,
  );

  const tokenConfigByPolicyId = new Map<string, WithOutputRef<TokenConfig>>();
  for (const utxo of utxos) {
    if (utxo.is_spent || utxo.payment_cred !== ctx.configHash || !utxo.inline_datum) continue;
    const tokenConfig = unwrap(parseTokenConfigDatum(utxo.inline_datum.bytes, ctx));
    for (const asset of utxo.asset_list ?? []) {
      if (asset.asset_name) continue;
      tokenConfigByPolicyId.set(asset.policy_id, {
        ...tokenConfig,
        outputRef: getKoiosOutputRef(utxo),
      });
    }
  }
  return queries.map((query) =>
    tokenConfigByPolicyId.get(query.registryNode.mintingLogicScript.hash),
  );
}

async function fetchKoiosProgrammableHoldings(
  queries: Parameters<DataProvider["fetchProgrammableHoldings"]>[0],
  ctx: KoiosCtx,
): Promise<ProgrammableHolding[][]> {
  return Promise.all(
    queries.map(async (query) => {
      const asset = parseUnit(query.unit);
      // Koios gives a null asset_name for an empty name, which a containment filter can't match
      let assetFilter = `cs.[{"policy_id":"${asset.policyId}"}]`;
      if (asset.assetName) {
        assetFilter = `cs.[{"policy_id":"${asset.policyId}","asset_name":"${asset.assetName}"}]`;
      }

      const holdings: ProgrammableHolding[] = [];
      for (let offset = 0; ; offset += KOIOS_MAX_ROWS) {
        const utxos = await postKoios(
          {
            path: "address_utxos",
            searchParams: {
              asset_list: assetFilter,
              order: "tx_hash,tx_index",
              offset: String(offset),
              limit: String(KOIOS_MAX_ROWS),
            },
            body: { _addresses: [query.address], _extended: true },
            schema: z.array(koiosUtxoSchema),
          },
          ctx,
        );

        for (const utxo of utxos) {
          if (utxo.is_spent) continue;
          for (const heldAsset of utxo.asset_list ?? []) {
            if (heldAsset.policy_id !== asset.policyId) continue;
            if ((heldAsset.asset_name ?? "") !== asset.assetName) continue;
            holdings.push({
              outputRef: getKoiosOutputRef(utxo),
              quantity: BigInt(heldAsset.quantity),
            });
          }
        }

        if (utxos.length < KOIOS_MAX_ROWS) break;
      }
      return holdings;
    }),
  );
}

async function fetchKoiosUtxos(
  queries: Parameters<DataProvider["fetchUtxos"]>[0],
  ctx: KoiosCtx,
): Promise<(Utxo | undefined)[]> {
  if (!queries.length) return [];
  const koiosUtxos = await postKoios(
    {
      path: "utxo_info",
      body: { _utxo_refs: queries.map((query) => query.outputRef), _extended: true },
      schema: z.array(koiosUtxoSchema),
    },
    ctx,
  );
  const utxoByOutputRef = new Map<OutputRef, Utxo>();
  for (const koiosUtxo of koiosUtxos) {
    if (koiosUtxo.is_spent) continue;
    utxoByOutputRef.set(getKoiosOutputRef(koiosUtxo), getUtxoFromKoios(koiosUtxo));
  }
  return queries.map((query) => utxoByOutputRef.get(query.outputRef));
}

async function fetchKoiosScripts(
  queries: Parameters<DataProvider["fetchScripts"]>[0],
  ctx: KoiosCtx,
): Promise<(ScriptSource | undefined)[]> {
  if (!queries.length) return [];
  const scriptInfos = await postKoios(
    {
      path: "script_info",
      body: { _script_hashes: queries.map((query) => query.hash) },
      schema: z.array(koiosScriptInfoSchema),
    },
    ctx,
  );

  const scriptSourceByHash = new Map<string, ScriptSource>();
  const creationTxHashes = new Set<string>();
  for (const scriptInfo of scriptInfos) {
    creationTxHashes.add(scriptInfo.creation_tx_hash);
    if (scriptInfo.bytes) {
      scriptSourceByHash.set(scriptInfo.script_hash, { code: scriptInfo.bytes });
    }
  }

  const txInfos = await postKoios(
    {
      path: "tx_info",
      body: { _tx_hashes: Array.from(creationTxHashes), _scripts: true },
      schema: z.array(koiosTxInfoSchema),
    },
    ctx,
  );
  const scriptHashByOutputRef = new Map<OutputRef, string>();
  for (const txInfo of txInfos) {
    for (const output of txInfo.outputs) {
      if (!output.reference_script) continue;
      scriptHashByOutputRef.set(getKoiosOutputRef(output), output.reference_script.hash);
    }
  }

  if (scriptHashByOutputRef.size) {
    const utxos = await postKoios(
      {
        path: "utxo_info",
        body: { _utxo_refs: Array.from(scriptHashByOutputRef.keys()) },
        schema: z.array(koiosUtxoSchema),
      },
      ctx,
    );
    for (const utxo of utxos) {
      const ref = getKoiosOutputRef(utxo);
      const scriptHash = scriptHashByOutputRef.get(ref);
      if (!utxo.is_spent && scriptHash) scriptSourceByHash.set(scriptHash, { ref });
    }
  }
  return queries.map((query) => scriptSourceByHash.get(query.hash));
}

type PostKoiosInput<T> = {
  path: string;
  searchParams?: Record<string, string>;
  body: unknown;
  schema: z.ZodType<T, z.ZodTypeDef, unknown>;
};

/** @throws on a failed request or an unexpected response, which the library catches */
async function postKoios<T>(input: PostKoiosInput<T>, ctx: KoiosCtx): Promise<T> {
  const url = new URL(`${ctx.koios.baseUrl.replace(/\/$/, "")}/${input.path}`);
  for (const [key, value] of Object.entries(input.searchParams ?? {})) {
    url.searchParams.set(key, value);
  }
  const headers: Record<string, string> = {
    accept: "application/json",
    "content-type": "application/json",
  };
  if (ctx.koios.apiKey) headers.authorization = `Bearer ${ctx.koios.apiKey}`;

  const response = await fetch(url, { method: "POST", headers, body: JSON.stringify(input.body) });
  if (!response.ok) {
    throw new Error(`Koios ${input.path} failed with status ${response.status}`);
  }
  return input.schema.parse(await response.json());
}

function getKoiosOutputRef(utxo: Pick<KoiosUtxo, "tx_hash" | "tx_index">): OutputRef {
  return `${utxo.tx_hash}#${utxo.tx_index}`;
}

function getUtxoFromKoios(utxo: KoiosUtxo): Utxo {
  const outputRef = getKoiosOutputRef(utxo);
  let script: ParsedScript | undefined;
  if (utxo.reference_script) {
    const version = stringToPlutusVersion(utxo.reference_script.type);
    if (version instanceof Error) {
      throw new Error(`UTxO ${outputRef} holds a native reference script, which is not supported`);
    }
    script = {
      type: "plutus",
      version,
      hash: utxo.reference_script.hash,
      cbor: utxo.reference_script.bytes ?? "",
    };
  }

  let dataHash: string | undefined;
  if (!utxo.inline_datum && utxo.datum_hash) dataHash = utxo.datum_hash;

  return {
    outputRef,
    address: utxo.address,
    value: {
      lovelace: BigInt(utxo.value),
      assets: (utxo.asset_list ?? []).map((asset) => ({
        policyId: asset.policy_id,
        assetName: asset.asset_name ?? "",
        quantity: BigInt(asset.quantity),
      })),
    },
    inlineDatum: utxo.inline_datum?.bytes,
    dataHash,
    script,
  };
}
