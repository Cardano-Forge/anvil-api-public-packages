export function pascalCase(input: string): string {
  const res = input.replace(/([-_][a-z])/g, (group) => {
    return group.toUpperCase().replace("-", "").replace("_", "");
  });
  return res.charAt(0).toUpperCase() + res.slice(1);
}
