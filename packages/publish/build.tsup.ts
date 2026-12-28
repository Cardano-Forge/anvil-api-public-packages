import { getTsupBuildConfig } from "@ada-anvil/tsup";
export default getTsupBuildConfig({
  entry: ["src"],
  bundle: false,
});
