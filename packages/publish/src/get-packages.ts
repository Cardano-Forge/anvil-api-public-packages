import fs from "node:fs";
import path from "node:path";

export type Packages = {
  published: string[];
  local: string[];
  manifestByName: Map<string, PackageManifest>;
};

type PackageManifest = {
  version: string;
  dependencies: Record<string, string>;
};

export function getPackages(): Packages {
  const rootDir = path.join(__dirname, "../../..");

  const packagesList = ["packages", "services"]
    .map((dir) => path.join(rootDir, dir))
    .filter(fs.existsSync)
    .flatMap((dirPath) =>
      fs
        .readdirSync(dirPath, { withFileTypes: true })
        .filter((dirent) => dirent.isDirectory())
        .map((dirent) => {
          const packageDir = path.join(dirPath, dirent.name);
          const packageJsonPath = path.join(packageDir, "package.json");

          try {
            const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, "utf-8"));
            return {
              name: packageJson.name,
              path: packageDir,
              manifest: {
                version: packageJson.version,
                dependencies: packageJson.dependencies ?? {},
              },
            };
          } catch {
            return null;
          }
        })
        .filter(
          (pkg): pkg is { name: string; path: string; manifest: PackageManifest } => pkg !== null,
        ),
    );

  return packagesList.reduce<Packages>(
    (acc, pkg) => {
      acc.manifestByName.set(pkg.name, pkg.manifest);
      const publishPath = path.join(pkg.path, "publish.ts");
      if (fs.existsSync(publishPath)) {
        acc.published.push(pkg.name);
      } else {
        acc.local.push(pkg.name);
      }
      return acc;
    },
    { published: [], local: [], manifestByName: new Map() },
  );
}
