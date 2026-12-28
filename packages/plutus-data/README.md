# @ada-anvil/plutus-data

Convert JSON to Plutus data and back using a [CIP-57](https://cips.cardano.org/cip/CIP-0057) blueprint.

```bash
npm install @ada-anvil/plutus-data @emurgo/cardano-serialization-lib-nodejs-gc@15 trynot zod@3
```

ESM only, Node.js 20.19 or later. From CommonJS, use `await import("@ada-anvil/plutus-data")`.

```ts
import { readFile } from "node:fs/promises";
import { parseData, plutusBlueprintSchema, serializeData } from "@ada-anvil/plutus-data";
import { unwrap } from "trynot"; // throws if the value is an Error

const blueprint = plutusBlueprintSchema.parse(JSON.parse(await readFile("plutus.json", "utf8")));
const datumSchema = blueprint.validators[0]?.datum?.schema;
if (!datumSchema) throw new Error("The validator has no datum");

const opts = { network: "preprod" as const, definitions: blueprint.definitions };

const datum = unwrap(serializeData({ owner: "<address>", price: "5000000" }, datumSchema, opts));
const datumHex = datum.to_hex();
const datumJson = unwrap(parseData(datum, datumSchema, opts));
```

For credentials instead of bech32 addresses, pass `addressFormat: "raw"` to `parseData`.
