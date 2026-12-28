import { createKoiosDataProvider } from "@ada-anvil/programmable-tokens";

export const koiosApiKey = "<your Koios API key>";

export const ctx = {
  network: "preprod" as const,
  dataProvider: createKoiosDataProvider(
    { baseUrl: "https://preprod.koios.rest/api/v1", apiKey: koiosApiKey },
    { network: "preprod" },
  ),
};
