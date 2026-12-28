import type { Network, OutputRef } from "@ada-anvil/utils";
import { assert, isErr, unwrap } from "trynot";
import { describe, expect, it, vi } from "vitest";
import type { DataProvider, ScriptSource } from "../src/data-provider";
import { resolveScripts } from "../src/resolve-scripts";

const network: Network = "preprod";

function buildDeploymentScript(byte: string) {
  return { hash: byte.repeat(28), ref: `${byte.repeat(32)}#0` as OutputRef };
}

const deployment = {
  programmableLogicBase: buildDeploymentScript("b0"),
  programmableLogicGlobal: buildDeploymentScript("b1"),
  transfer: buildDeploymentScript("b2"),
  thirdParty: buildDeploymentScript("b3"),
  issuanceLogic: buildDeploymentScript("b4"),
  registry: { hash: "b5".repeat(28) },
  coreRules: buildDeploymentScript("c0"),
  enforcement: buildDeploymentScript("c1"),
  config: buildDeploymentScript("c2"),
  lists: buildDeploymentScript("c3"),
};

const mintingLogicHash = "31".repeat(28);

function createDataProvider(scriptSourceByHash: Map<string, ScriptSource>) {
  return {
    fetchScripts: vi.fn(async (queries: Parameters<DataProvider["fetchScripts"]>[0]) =>
      queries.map((query) => scriptSourceByHash.get(query.hash)),
    ),
  };
}

describe("resolveScripts", () => {
  it("should take the deployment reference scripts without a lookup and fetch the others", async () => {
    const mintingLogicSource = { ref: `${"31".repeat(32)}#2` as OutputRef };
    const registrySource = { code: "4e4d01000033222220051200120011" };
    const dataProvider = createDataProvider(
      new Map<string, ScriptSource>([
        [mintingLogicHash, mintingLogicSource],
        [deployment.registry.hash, registrySource],
      ]),
    );

    const scriptSourceByHash = unwrap(
      await resolveScripts(
        [deployment.coreRules.hash, mintingLogicHash, deployment.registry.hash, mintingLogicHash],
        { network, deployment, dataProvider },
      ),
    );

    expect(scriptSourceByHash).toStrictEqual(
      new Map<string, ScriptSource>([
        [deployment.coreRules.hash, { ref: deployment.coreRules.ref }],
        [mintingLogicHash, mintingLogicSource],
        [deployment.registry.hash, registrySource],
      ]),
    );
    expect(dataProvider.fetchScripts).toHaveBeenCalledWith([
      { hash: mintingLogicHash },
      { hash: deployment.registry.hash },
    ]);
  });

  it("should fail when a script has no source", async () => {
    const result = await resolveScripts([mintingLogicHash], {
      network,
      deployment,
      dataProvider: createDataProvider(new Map()),
    });

    assert(isErr(result));
    expect(result.message).toBe(
      `Failed to resolve the scripts > Script ${mintingLogicHash} has no reference UTxO and no known code`,
    );
  });
});
