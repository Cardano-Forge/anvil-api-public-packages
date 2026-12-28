export const BigMath = {
  max: (...values: bigint[]) => values.reduce((max, curr) => (max >= curr ? max : curr)),
  min: (...values: bigint[]) => values.reduce((min, curr) => (min <= curr ? min : curr)),
};
