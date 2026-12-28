import type { Utxo } from "@ada-anvil/csl";
import type { OutputRef } from "@ada-anvil/utils";
import type { ListNode } from "./list";
import type { RegistryNode } from "./registry-node";
import type { TokenConfig } from "./token-config";

export type WithOutputRef<T> = T & { outputRef: OutputRef };

type DataProviderResults<T> = Promise<Array<T | undefined>>;

/** `code` is the script CBOR hex */
export type ScriptSource = { ref: OutputRef } | { code: string };

/** The quantity of the queried unit in one UTxO */
export type ProgrammableHolding = { outputRef: OutputRef; quantity: bigint };

/**
 * Results in query order. A method throws on a failure, such as a failed request: the library
 * catches it and returns it as an `Error`
 */
export interface DataProvider {
  /** Greatest key at or below `key` */
  fetchRegistryNodesAtOrBelow(
    queries: Array<{ key: string }>,
  ): DataProviderResults<WithOutputRef<RegistryNode>>;
  /** Greatest key at or below `key` within `listId` */
  fetchListNodesAtOrBelow(
    queries: Array<{ listId: string; key: string }>,
  ): DataProviderResults<WithOutputRef<ListNode>>;
  /** `undefined` for a token outside the substandard */
  fetchTokenConfigs(
    queries: Array<{ registryNode: Pick<RegistryNode, "mintingLogicScript"> }>,
  ): DataProviderResults<WithOutputRef<TokenConfig>>;
  /** The UTxO that holds the script as reference script when one is known, else its code */
  fetchScripts(queries: Array<{ hash: string }>): DataProviderResults<ScriptSource>;
  /** Unspent UTxOs at `address` that hold `unit` (policy id + asset name hex), without their outputs */
  fetchProgrammableHoldings(
    queries: Array<{ address: string; unit: string }>,
  ): Promise<ProgrammableHolding[][]>;
  /** `undefined` for an unknown or spent UTxO */
  fetchUtxos(queries: Array<{ outputRef: OutputRef }>): DataProviderResults<Utxo>;
}
