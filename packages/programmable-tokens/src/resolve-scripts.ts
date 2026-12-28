import { err } from "@ada-anvil/utils";
import type { Result } from "trynot";
import type { DataProvider, ScriptSource } from "./data-provider";
import { type Deployment, type DeploymentCtx, getDeployment } from "./deployment";

type DeploymentScriptName = Exclude<keyof Deployment, "protocolParamsRef">;

const deploymentScriptNames = [
  "programmableLogicBase",
  "programmableLogicGlobal",
  "transfer",
  "thirdParty",
  "issuanceLogic",
  "registry",
  "coreRules",
  "enforcement",
  "config",
  "lists",
] as const satisfies DeploymentScriptName[];

/**
 * The source of each script: the reference script of a deployment script, with no lookup, else
 * what the data provider knows, its reference UTxO first
 * @returns Error when a script has no source
 */
export async function resolveScripts(
  hashes: Iterable<string>,
  ctx: { dataProvider: Pick<DataProvider, "fetchScripts"> } & DeploymentCtx<DeploymentScriptName>,
): Promise<Result<Map<string, ScriptSource>>> {
  try {
    const deployment = getDeployment(ctx);
    const deploymentRefByHash = new Map<string, ScriptSource>();
    for (const scriptName of deploymentScriptNames) {
      const ref = deployment[scriptName].ref;
      if (ref) deploymentRefByHash.set(deployment[scriptName].hash, { ref });
    }

    const scriptSourceByHash = new Map<string, ScriptSource>();
    const fetchedHashes: string[] = [];
    for (const hash of hashes) {
      const deploymentRef = deploymentRefByHash.get(hash);
      if (deploymentRef) {
        scriptSourceByHash.set(hash, deploymentRef);
      } else if (!fetchedHashes.includes(hash)) {
        fetchedHashes.push(hash);
      }
    }
    if (!fetchedHashes.length) return scriptSourceByHash;

    const scriptSources = await ctx.dataProvider.fetchScripts(
      fetchedHashes.map((hash) => ({ hash })),
    );
    for (const [hashIndex, hash] of fetchedHashes.entries()) {
      const scriptSource = scriptSources[hashIndex];
      if (!scriptSource) throw new Error(`Script ${hash} has no reference UTxO and no known code`);
      scriptSourceByHash.set(hash, scriptSource);
    }
    return scriptSourceByHash;
  } catch (error) {
    return err(error, "Failed to resolve the scripts");
  }
}
