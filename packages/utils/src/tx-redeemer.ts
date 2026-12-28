export const txRedeemerPurposes = ["spend", "mint", "cert", "reward"] as const;
export type TxRedeemerPurpose = (typeof txRedeemerPurposes)[number];
export type TxRedeemerIndex = number;

export function isTxRedeemerPurpose(obj?: unknown): obj is TxRedeemerPurpose {
  if (typeof obj !== "string") {
    return false;
  }
  return txRedeemerPurposes.includes(obj.toLowerCase() as TxRedeemerPurpose);
}
