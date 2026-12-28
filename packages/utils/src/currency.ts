export function adaToLovelace(ada: bigint | number | undefined): bigint {
  if (!ada || Number.isNaN(ada)) {
    return 0n;
  }
  if (typeof ada === "number") {
    return BigInt(Math.round(ada * 1_000_000));
  }
  return ada * 1_000_000n;
}

export function lovelaceToAda(lovelace: number | bigint | undefined): number {
  if (!lovelace || Number.isNaN(lovelace)) {
    return 0;
  }
  const res = Number(lovelace) / 1_000_000;
  return Number(res.toFixed(6));
}
