import type { Options } from "tsup";
import { getPackages } from "./get-packages";

export const externalDeps = [
  "@emurgo/cardano-serialization-lib-nodejs-gc",
  "zod",
  "cassandra-driver",
  "trynot",
  "cachedts",
];

export function getDefaultPublishConfig(): Options {
  const packages = getPackages();
  return {
    entry: ["src/index.ts"],
    format: ["cjs", "esm"],
    dts: { resolve: true },
    clean: true,
    outDir: "out",
    splitting: true,
    treeshake: true,
    // We use the local pkg name here because the org is rewritten **after** the build
    noExternal: packages.local,
    external: packages.published.concat(externalDeps),
  };
}

export function getTsupPublishConfig(opts: Partial<Options> = {}): Options {
  const defaultConfig = getDefaultPublishConfig();
  return { ...defaultConfig, ...opts };
}
