import { describe, expect, it } from "vitest";
import { MAX_METADATA_STRING_LENGTH, serializeMetadata } from "../src/serialize-metadata";

describe("serializeMetadata", () => {
  it("should serialize a simple object", () => {
    const metadata = { name: "John Doe", age: 30 };
    const serializedMetadata = serializeMetadata(metadata);
    expect(serializedMetadata).toEqual({ name: "John Doe", age: 30 });
  });

  it("should chunk long strings", () => {
    const metadata = {
      description: "aaaaaaaaaabbbbbbbbbbbcccccccccccdddddddddddeeeeeeeeeffffffffffgggggggggghhhhhh",
    };
    const serializedMetadata = serializeMetadata(metadata);
    expect(serializedMetadata.description).toBeInstanceOf(Array);
    expect(serializedMetadata.description.length).toBeGreaterThan(1);
    expect(
      (serializedMetadata.description as string[]).every(
        (chunk) => chunk.length <= MAX_METADATA_STRING_LENGTH,
      ),
    ).toBe(true);
  });

  it("should convert all strings to arrays if specified", () => {
    const metadata = { name: "John Doe", age: 30, description: "This is a description." };
    const serializedMetadata = serializeMetadata(metadata, { convertAllStringsToArrays: true });
    expect(serializedMetadata.name).toBeInstanceOf(Array);
    expect(serializedMetadata.age).toBe(30);
    expect(serializedMetadata.description).toBeInstanceOf(Array);
  });

  it("should leave array values alone", () => {
    const metadata = { [674]: { msg: ["Wayup Transaction"] } };
    const serializedMetadata = serializeMetadata(metadata, { convertAllStringsToArrays: true });
    expect(serializedMetadata[674].msg).toBeInstanceOf(Array);
    expect(serializedMetadata[674].msg.length).toBe(1);
    expect(serializedMetadata[674].msg[0]).toBe("Wayup Transaction");
  });

  it("should recursively serialize nested objects", () => {
    const metadata = {
      person: {
        name: "John Doe",
        age: 30,
        address: {
          street: "123 Main St",
          city: "Anytown",
          state: "CA",
          description:
            "aaaaaaaaaabbbbbbbbbbbcccccccccccdddddddddddeeeeeeeeeffffffffffgggggggggghhhhhh",
        },
      },
    };
    const serializedMetadata = serializeMetadata(metadata);
    expect(serializedMetadata.person.name).toBe("John Doe");
    expect(serializedMetadata.person.age).toBe(30);
    expect(serializedMetadata.person.address.street).toBe("123 Main St");
    expect(serializedMetadata.person.address.city).toBe("Anytown");
    expect(serializedMetadata.person.address.state).toBe("CA");
    expect(serializedMetadata.person.address.description).toBeInstanceOf(Array);
    expect(serializedMetadata.person.address.description.length).toBeGreaterThan(1);
    expect(
      (serializedMetadata.person.address.description as string[]).every(
        (chunk) => chunk.length <= MAX_METADATA_STRING_LENGTH,
      ),
    ).toBe(true);
  });
});
