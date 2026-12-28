import type { FromValueOutput } from "./from-value";

export type ValueRecord = {
  [policyId: string]: {
    [assetName: string]: string | number | bigint;
  };
};

export function fromValueRecord(record: ValueRecord | null | undefined): FromValueOutput {
  return Object.entries(record ?? {}).reduce<FromValueOutput>(
    (acc, [policyId, assets]) => {
      if (policyId === "ada") {
        acc.lovelace = BigInt(assets.lovelace);
      } else {
        acc.assets.push(
          ...Object.entries(assets).map(([assetName, quantity]) => ({
            policyId,
            assetName,
            quantity: BigInt(quantity),
          })),
        );
      }
      return acc;
    },
    {
      lovelace: 0n,
      assets: [],
    },
  );
}
