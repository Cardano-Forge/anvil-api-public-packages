import type { OutputRef } from "@ada-anvil/utils";
import { describe, expect, it } from "vitest";
import { sortOutputRefs } from "../src/sort-output-refs";

const sortedOutputRefs: OutputRef[] = [
  "0691fd7e233d0b913a501b39815d2a3fa4b6f0721160a20213bc76a4687cb343#0",
  "0691fd7e233d0b913a501b39815d2a3fa4b6f0721160a20213bc76a4687cb343#2",
  "0691fd7e233d0b913a501b39815d2a3fa4b6f0721160a20213bc76a4687cb343#3",
  "0691fd7e233d0b913a501b39815d2a3fa4b6f0721160a20213bc76a4687cb343#4",
  "0691fd7e233d0b913a501b39815d2a3fa4b6f0721160a20213bc76a4687cb343#6",
  "0691fd7e233d0b913a501b39815d2a3fa4b6f0721160a20213bc76a4687cb343#15",
  "0691fd7e233d0b913a501b39815d2a3fa4b6f0721160a20213bc76a4687cb343#256",
  "337d34c496b779eceb199208dfb79ba6bbfe7fecc0743e646a08c5c79aa43335#1",
  "633817884e0d11548fa04737d813c86a05809b2d8f6b4e066a77b1ac34a5f0b7#0",
  "de75b520338c7efe0668bfc321c85487f2e089f548d086fb2fa133a05927e981#0",
  "ea9817808f2639e033375f303fd5bd8456965dba8a7a22c7777df76c9fca7331#0",
  "ffb44ef5f8cd62c841e6590f10298b0c310e7550a60c14edda0b4181454dd755#0",
];

describe("sortOutputRefs", () => {
  it("should sort by tx hash then numerically by index", () => {
    expect(sortOutputRefs(sortedOutputRefs)).toEqual(sortedOutputRefs);
    expect(sortOutputRefs(sortedOutputRefs.toReversed())).toEqual(sortedOutputRefs);
    for (let attempt = 0; attempt < 100; attempt++) {
      const scrambledOutputRefs = sortedOutputRefs.toSorted(() => Math.random() - 0.5);
      expect(sortOutputRefs(scrambledOutputRefs)).toEqual(sortedOutputRefs);
    }
  });
});
