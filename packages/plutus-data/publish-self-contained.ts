import { externalDeps, getPackages, getTsupPublishConfig, publish } from "@ada-anvil/publish";

async function main() {
  const packages = getPackages();
  const buildConfig = getTsupPublishConfig({
    noExternal: packages.local.concat(packages.published),
    external: externalDeps,
  });
  return publish(buildConfig, {
    rewriteLocalPkgImports: false,
    dependenciesMode: "prod",
  });
}

main();
