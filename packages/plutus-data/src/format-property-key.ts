import { camelCase, pascalCase } from "@ada-anvil/utils";

export const propertyKeyFormats = ["camelCase", "PascalCase"] as const;
export type PropertyKeyFormat = (typeof propertyKeyFormats)[number];

export function formatPropertyKey(key: string, format?: PropertyKeyFormat) {
  switch (format) {
    case "camelCase":
      return camelCase(key);
    case "PascalCase":
      return pascalCase(key);
    default:
      return key;
  }
}
