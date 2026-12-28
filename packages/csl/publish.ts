import { getTsupPublishConfig, publish } from "@ada-anvil/publish";

async function main() {
  const buildConfig = getTsupPublishConfig({
    entry: { index: "src/publish-index.ts" },
    format: "esm",
  });
  return publish(buildConfig, { org: "@ada-anvil" });
}

main();
