import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { merge } from "./merge";

function getDefaultFile() {
  const __dirname = dirname(fileURLToPath(import.meta.url));
  return `${__dirname.split("/packages").at(0)}/dump.json`;
}

// biome-ignore lint/suspicious/noExplicitAny: any JSON can be dumped
type DumpData = any;

/**
 * Appends anything to a JSON dump file.
 * Deeply merges existing data with new one.
 */
export function dump(data: DumpData, { file = getDefaultFile() } = {}) {
  let existing = {};
  if (existsSync(file)) {
    const contents = readFileSync(file, { encoding: "utf8" });
    existing = JSON.parse(contents);
  }
  const updated = merge(existing, data);
  writeFileSync(file, JSON.stringify(updated));
}

dump.read = ({ file = getDefaultFile() } = {}) => {
  if (!existsSync(file)) {
    return undefined;
  }
  const contents = readFileSync(file, { encoding: "utf8" });
  return JSON.parse(contents);
};

dump.reset = ({ file = getDefaultFile() } = {}) => {
  if (existsSync(file)) {
    rmSync(file);
  }
};
