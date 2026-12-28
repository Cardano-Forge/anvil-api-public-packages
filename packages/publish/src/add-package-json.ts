import { readFile, writeFile } from "node:fs/promises";
import { type Result, isErr } from "trynot";
import { LOCAL_PKG_ORG, PUBLISHED_PKG_ORG } from "./constants";
import { getPackages } from "./get-packages";

const CSL_PKG = "@emurgo/cardano-serialization-lib-nodejs-gc";

export type AddPackageJsonOpts = {
  outDir: string;
  dtsOnly: boolean;
  isEsmOnly: boolean;
  name?: string;
  /** `@cardano-forge` on GitHub Packages by default, `@ada-anvil` on npmjs */
  org?: string;
  peerDependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  external?: (string | RegExp)[];
  dependenciesMode?: "peer" | "prod";
};

export async function addPackageJson(opts: AddPackageJsonOpts) {
  if (!opts.dependenciesMode) {
    opts.dependenciesMode = "peer";
  }
  const pkg = JSON.parse(await readFile("./package.json", "utf8"));
  const name = opts.name ?? pkg.name.split("/")[1];
  if (!name) {
    throw new Error("Missing package name");
  }

  const res: Record<string, unknown> = {
    name: `${opts.org ?? PUBLISHED_PKG_ORG}/${name}`,
    version: pkg.version,
    type: "module",
    files: ["**"],
  };

  for (const field of ["description", "license", "repository", "engines"]) {
    if (pkg[field] !== undefined) res[field] = pkg[field];
  }

  if (pkg.sideEffects !== undefined) {
    res.sideEffects = pkg.sideEffects;
  }

  if (opts.dtsOnly) {
    Object.assign(res, {
      types: "./index.d.ts",
      typings: "./index.d.ts",
      exports: {
        ".": {
          types: "./index.d.ts",
          import: "./index.d.ts",
          require: "./index.d.ts",
        },
      },
    });
  } else if (opts.isEsmOnly) {
    Object.assign(res, {
      types: "./index.d.ts",
      exports: {
        "./package.json": "./package.json",
        // Not `default`: `require` of csl would return the exports of the Emurgo library only
        ".": { types: "./index.d.ts", import: "./index.js" },
      },
    });
  } else {
    Object.assign(res, {
      main: "./index.cjs",
      module: "./index.js",
      types: "./index.d.ts",
      exports: {
        "./package.json": "./package.json",
        ".": {
          require: {
            types: "./index.d.cts",
            default: "./index.cjs",
          },
          import: {
            types: "./index.d.ts",
            default: "./index.js",
          },
        },
      },
    });
  }

  if (opts.devDependencies) {
    res.devDependencies = opts.devDependencies;
  }

  const dependencies = extractDependencies(pkg, pkg.dependencies, opts);
  if (dependencies.size > 0) {
    if (opts.dependenciesMode === "peer") {
      res.peerDependencies = Object.fromEntries(dependencies);
    } else {
      res.dependencies = Object.fromEntries(dependencies);
    }
  }

  writeFile(`${opts.outDir}/package.json`, JSON.stringify(res, null, 2));
}

function extractDependencies(
  // biome-ignore lint/suspicious/noExplicitAny:
  pkg: any,
  record: Record<string, string> | undefined,
  opts: AddPackageJsonOpts,
): Map<string, string> {
  if (opts.peerDependencies) {
    return new Map(Object.entries(opts.peerDependencies));
  }

  const dependencies = new Map<string, string>();
  const manifestByName = getPackages().manifestByName;

  for (const [name, version] of Object.entries(record ?? {})) {
    if (name.startsWith(LOCAL_PKG_ORG)) {
      const isExternal = !!opts.external?.includes(name);
      if (isExternal) {
        // Sibling packages are published in lockstep, so they depend on each other's exact version
        const siblingVersion = manifestByName.get(name)?.version;
        if (!siblingVersion) throw new Error(`Missing the version of ${name}`);
        dependencies.set(
          name.replace(LOCAL_PKG_ORG, opts.org ?? PUBLISHED_PKG_ORG),
          siblingVersion,
        );
      }
      continue;
    }
    if (typeof version !== "string") {
      continue;
    }
    const parsedVersion = parseVersion(version);
    if (isErr(parsedVersion)) {
      continue;
    }
    if (opts.dependenciesMode === "prod") {
      dependencies.set(name, version);
    } else {
      dependencies.set(name, `${parsedVersion.major}.x`);
    }
  }

  if (pkg.dependencies?.[`${LOCAL_PKG_ORG}/csl`]) {
    const cslVersion = manifestByName.get(`${LOCAL_PKG_ORG}/csl`)?.dependencies[CSL_PKG];
    if (!cslVersion) throw new Error(`Missing ${CSL_PKG} in the csl package.json`);
    dependencies.set(CSL_PKG, cslVersion);
  }

  return dependencies;
}

type ParsedVersion = {
  major: number;
  minor: number;
  patch: number;
};

function parseVersion(version: string): Result<ParsedVersion> {
  const [major, minor, patch] = version.split(".").map((v) => Number(v.replace("^", "")));
  if (Number.isNaN(major) || Number.isNaN(minor) || Number.isNaN(patch)) {
    return new Error(`Invalid version: ${version}`);
  }
  return { major, minor, patch };
}
