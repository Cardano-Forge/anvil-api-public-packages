import { getTsupPublishConfig, publish } from "@ada-anvil/publish";

async function main() {
  const buildConfig = getTsupPublishConfig({ format: "esm" });
  return publish(buildConfig, { org: "@ada-anvil", dependenciesMode: "prod" });
}

main();
