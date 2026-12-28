import type { ParsedValue } from "@ada-anvil/csl";
import { getAssetUnit, parseAssetName } from "@ada-anvil/utils";

export function getQuantityByUnit(value: Pick<ParsedValue, "assets">): Map<string, bigint> {
  const quantityByUnit = new Map<string, bigint>();
  for (const asset of value.assets) {
    const unit = getAssetUnit({
      policyId: asset.policyId,
      assetName: parseAssetName(asset.assetName),
    });
    addQuantity({ unit, quantity: BigInt(asset.quantity) }, { quantityByUnit });
  }
  return quantityByUnit;
}

type AddQuantityInput = {
  unit: string;
  quantity: bigint;
};

export function addQuantity(
  input: AddQuantityInput,
  mut: { quantityByUnit: Map<string, bigint> },
): void {
  mut.quantityByUnit.set(input.unit, (mut.quantityByUnit.get(input.unit) ?? 0n) + input.quantity);
}

type GetMissingUnitsInput = {
  requiredUnits: Map<string, bigint>;
  providedUnits: Map<string, bigint>;
};

export function getMissingUnits(input: GetMissingUnitsInput): Map<string, bigint> {
  const missingUnits = new Map<string, bigint>();
  for (const [unit, requiredQuantity] of input.requiredUnits) {
    const missingQuantity = requiredQuantity - (input.providedUnits.get(unit) ?? 0n);
    if (missingQuantity > 0n) missingUnits.set(unit, missingQuantity);
  }
  return missingUnits;
}
