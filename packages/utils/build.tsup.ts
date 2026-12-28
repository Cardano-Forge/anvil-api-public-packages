import { getTsupBuildConfig } from "@ada-anvil/tsup";
export default getTsupBuildConfig({
  entry: ["src/index.ts", "src/dump.ts"],
});
