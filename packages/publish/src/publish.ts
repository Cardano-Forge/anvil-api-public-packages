import { existsSync } from "node:fs";
import { copyFile, readFile } from "node:fs/promises";
import { join } from "node:path";
import { type Options, build } from "tsup";
import { type AddPackageJsonOpts, addPackageJson } from "./add-package-json";
import { buildInternalPackageTypes } from "./build-internal-package-types";
import { LOCAL_PKG_ORG, PUBLISHED_PKG_ORG } from "./constants";

export type PublishOpts = {
  rewriteLocalPkgImports?: boolean;
} & Pick<
  AddPackageJsonOpts,
  "name" | "org" | "peerDependencies" | "devDependencies" | "dependenciesMode"
>;

type RewritePublishedLocalPkgImportsInput = {
  outDir: string;
  org: string;
};

async function rewritePublishedLocalPkgImports(input: RewritePublishedLocalPkgImportsInput) {
  const { readdir, readFile, writeFile } = await import("node:fs/promises");
  const { join } = await import("node:path");
  const files = await readdir(input.outDir);
  for (const file of files) {
    const filePath = join(input.outDir, file);
    const contents = await readFile(filePath, "utf8");
    const rewrittenContents = contents.replaceAll(`${LOCAL_PKG_ORG}/`, `${input.org}/`);
    if (contents !== rewrittenContents) {
      await writeFile(filePath, rewrittenContents);
    }
  }
}

export async function publish(config: Options, opts: PublishOpts = {}) {
  const outDir = config.outDir ?? "dist";
  const format = config.format ?? "esm";
  const external = config.external ?? [];
  const dtsOnly = typeof config.dts === "object" ? (config.dts.only ?? false) : false;
  await build({ ...config, outDir, format, external });
  const org = opts.org ?? PUBLISHED_PKG_ORG;
  const rewriteLocalPkgImports = (opts.rewriteLocalPkgImports ?? true) && org !== LOCAL_PKG_ORG;
  if (rewriteLocalPkgImports) {
    console.log("Rewriting imports in all build files...");
    await rewritePublishedLocalPkgImports({ outDir, org });
  } else {
    console.log("Skipping imports rewrite...");
  }
  console.log("Building internal package types...");
  await buildInternalPackageTypes({ outDir, format, external });
  console.log("Adding package.json...");
  await addPackageJson({ outDir, dtsOnly, isEsmOnly: format === "esm", external, ...opts });

  const pkg = JSON.parse(await readFile("./package.json", "utf8"));
  if (pkg.license === "Apache-2.0") {
    let sharedDir = "../../public-packages";
    if (!existsSync(sharedDir)) sharedDir = "../..";

    await copyFile("README.md", join(outDir, "README.md"));
    for (const file of ["LICENSE", "NOTICE"]) {
      await copyFile(join(sharedDir, file), join(outDir, file));
    }
  }
}
