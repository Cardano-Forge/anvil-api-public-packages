# Anvil public packages

Open source npm packages from [Anvil](https://ada-anvil.io)'s private monorepo:

- [`@ada-anvil/programmable-tokens`](packages/programmable-tokens): helpers for CIP-113 programmable token transaction building
- [`@ada-anvil/plutus-data`](packages/plutus-data): convert JSON to Plutus data and back using a CIP-57 blueprint
- [`@ada-anvil/csl`](packages/csl): utils for the Cardano serialization library
- [`@ada-anvil/utils`](packages/utils): utils shared by the other packages

Development happens in the monorepo and gets synced here on each release. PRs are disabled, but issues are welcome. Security issues can be reported privately in the Security tab.

To build and test everything:

```bash
npm ci
npm run build
npm run test
```

Licensed under [Apache 2.0](LICENSE).
