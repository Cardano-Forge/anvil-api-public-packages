export const networks = ["mainnet", "preprod", "preview"] as const;
export const networkIds = [0, 1] as const;

export type Network = (typeof networks)[number];
export type NetworkId = (typeof networkIds)[number];

export function getNetworkId(network: Network | NetworkId): NetworkId {
  if (typeof network === "number") {
    return network;
  }
  return network === "mainnet" ? 1 : 0;
}
