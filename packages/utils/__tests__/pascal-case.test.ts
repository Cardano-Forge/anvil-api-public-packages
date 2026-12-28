import { expect, test } from "vitest";
import { pascalCase } from "../src";

test("pascalCase", () => {
  expect(pascalCase("my_property_name")).toBe("MyPropertyName");
  expect(pascalCase("my-property-name")).toBe("MyPropertyName");
  expect(pascalCase("MyPropertyName")).toBe("MyPropertyName");
});
