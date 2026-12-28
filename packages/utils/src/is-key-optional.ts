export type IsKeyOptional<T, Keys extends keyof T> = {
  [Key in Keys]?: T[Key];
} extends Pick<T, Keys>
  ? true
  : false;
