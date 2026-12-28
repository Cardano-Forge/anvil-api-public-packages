import { expect, test } from "vitest";
import { snakeCase } from "../src";

test("snakeCase", () => {
  expect(snakeCase("my_property_name")).toBe("my_property_name");
  expect(snakeCase("UPPERCASE")).toBe("uppercase");
  expect(snakeCase("number1Thing")).toBe("number1_thing");
  expect(snakeCase("myPropertyName")).toBe("my_property_name");
  expect(snakeCase("my-property-name")).toBe("my_property_name");
  expect(snakeCase("MyPropertyName")).toBe("my_property_name");
});
