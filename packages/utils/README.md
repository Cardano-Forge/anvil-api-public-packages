# @ada-anvil/utils

Utils shared by the `@ada-anvil` packages.

```bash
npm install @ada-anvil/utils trynot zod@3
```

ESM only, Node.js 20.19 or later. From CommonJS, use `await import("@ada-anvil/utils")`.

```ts
import { getOutputRef, parseUnit, unixTimeToEnclosingSlot } from "@ada-anvil/utils";

const unit = "1af660e4c58514a2f0ea167deca340381e55bed4aea60bc09c211417416e76696c";
const { policyId, assetName } = parseUnit(unit); // both hex

const outputRef = getOutputRef("<tx hash>", 0); // "<tx hash>#0"
const slot = unixTimeToEnclosingSlot(Date.now(), { network: "preprod" });
```
