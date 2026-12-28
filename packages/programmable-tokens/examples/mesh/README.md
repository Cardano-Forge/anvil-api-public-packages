# Examples with Mesh

```bash
npm install @ada-anvil/programmable-tokens trynot @meshsdk/core
```

Set your Koios API key in [`setup.ts`](setup.ts).

- [`transfer.ts`](transfer.ts)
- [`mint.ts`](mint.ts)
- [`burn.ts`](burn.ts): burn as the minter. The token owner has to sign too. In this example they are the same wallet.
- [`seize.ts`](seize.ts)
- [`enforcer-burn.ts`](enforcer-burn.ts): burn as the enforcer

All the examples use `buildTx` from [`build-tx.ts`](build-tx.ts). Replace it if you use another tx builder.
