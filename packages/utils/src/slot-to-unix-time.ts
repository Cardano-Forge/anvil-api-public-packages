// @src https://github.com/spacebudz/lucid/blob/0.10.7/src/plutus/time.ts

import type { Network } from "./network";

export type SlotConfig = {
  zeroTime: number;
  zeroSlot: number;
  slotLength: number;
};

export const SLOT_CONFIG_BY_NETWORK: Record<Network, SlotConfig> = {
  mainnet: {
    zeroTime: 1596059091000,
    zeroSlot: 4492800,
    slotLength: 1000,
  },
  preview: {
    zeroTime: 1666656000000,
    zeroSlot: 0,
    slotLength: 1000,
  },
  preprod: {
    zeroTime: 1654041600000 + 1728000000,
    zeroSlot: 86400,
    slotLength: 1000,
  },
};

export function slotToBeginUnixTime(slot: number, opts: { network: Network }): number {
  const slotConfig = SLOT_CONFIG_BY_NETWORK[opts.network];
  const msAfterBegin = (slot - slotConfig.zeroSlot) * slotConfig.slotLength;
  return slotConfig.zeroTime + msAfterBegin;
}

export function unixTimeToEnclosingSlot(unixTime: number, opts: { network: Network }): number {
  const slotConfig = SLOT_CONFIG_BY_NETWORK[opts.network];
  const timePassed = unixTime - slotConfig.zeroTime;
  const slotsPassed = Math.floor(timePassed / slotConfig.slotLength);
  return slotsPassed + slotConfig.zeroSlot;
}
