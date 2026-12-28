export function getAssetUnit(asset: { policyId: string; assetName: string }): string {
  return `${asset.policyId}${asset.assetName}`;
}
