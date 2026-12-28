# @ada-anvil/csl

Utils for the [Cardano serialization library](https://github.com/Emurgo/cardano-serialization-lib) (re-exported).

```bash
npm install @ada-anvil/csl @emurgo/cardano-serialization-lib-nodejs-gc@15 trynot zod@3
```

ESM only, Node.js 20.19 or later. From CommonJS, use `await import("@ada-anvil/csl")`.

```ts
import { PrivateKey, parseAddress, signTx } from "@ada-anvil/csl";
import { isErr } from "trynot";

export function signWithKey(txHex: string, privateKeyBech32: string): string {
  const signedTx = signTx(txHex, PrivateKey.from_bech32(privateKeyBech32));
  if (isErr(signedTx)) throw signedTx;
  return signedTx.to_hex();
}

const address = parseAddress("<address>", { network: "preprod" }); // Address | Error
```
