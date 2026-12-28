import { expect, test } from "vitest";
import { camelCase, camelCaseKeys } from "../src";

test("camelCase", () => {
  expect(camelCase("my_property_name")).toBe("myPropertyName");
  expect(camelCase("my-property-name")).toBe("myPropertyName");
  expect(camelCase("MyPropertyName")).toBe("myPropertyName");
});

test("camelCaseKeys", () => {
  expect(
    camelCaseKeys({
      user_info: { first_name: "joe", last_name: "blo" },
      company_info: { job_description: "dev" },
    }),
  ).toStrictEqual({
    userInfo: { firstName: "joe", lastName: "blo" },
    companyInfo: { jobDescription: "dev" },
  });
  expect(camelCaseKeys("a")).toBe("a");
  expect(camelCaseKeys(1)).toBe(1);
  expect(camelCaseKeys(null)).toBe(null);
  expect(camelCaseKeys(undefined)).toBe(undefined);
  expect(camelCaseKeys(["a", "b"])).toStrictEqual(["a", "b"]);
});
