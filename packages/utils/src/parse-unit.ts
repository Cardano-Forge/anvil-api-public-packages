export function parseUnit(unit: string): { policyId: string; assetName: string } {
  let assetName = unit.slice(56);
  if (assetName.startsWith(".")) {
    assetName = assetName.slice(1);
  }
  return { policyId: unit.slice(0, 56), assetName };
}
