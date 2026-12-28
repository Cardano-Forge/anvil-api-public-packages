import { assert } from "trynot";
import type { DefinedShape } from "./define-shape";
import type { Data } from "./types";

export function isOption(shape: DefinedShape): shape is { anyOf: [Data, Data] } {
  try {
    assert("anyOf" in shape);
    assert(shape.anyOf?.length === 2);
    const [someShape, noneShape] = shape.anyOf;
    assert(someShape.title === "Some");
    assert("dataType" in someShape);
    assert(someShape.dataType === "constructor");
    assert(noneShape.title === "None");
    assert("dataType" in noneShape);
    assert(noneShape.dataType === "constructor");
    assert(noneShape.fields.length === 0);
    return true;
  } catch {
    return false;
  }
}

export function isBool(shape: DefinedShape): shape is { anyOf: [Data, Data] } {
  try {
    assert("anyOf" in shape);
    assert(shape.anyOf?.length === 2);
    const [falseShape, trueShape] = shape.anyOf;
    assert(falseShape.title === "False");
    assert("dataType" in falseShape);
    assert(falseShape.dataType === "constructor");
    assert(falseShape.fields.length === 0);
    assert(trueShape.title === "True");
    assert("dataType" in trueShape);
    assert(trueShape.dataType === "constructor");
    assert(trueShape.fields.length === 0);
    return true;
  } catch {
    return false;
  }
}
