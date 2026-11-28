import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadResortDirectory } from "./load-resorts.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const directory = process.argv[2] || path.join(root, "data", "resorts");
const { resorts, errors } = loadResortDirectory(directory);

if (errors.length > 0) {
  for (const error of errors) {
    console.error(error);
  }
  process.exit(1);
}

console.log(`Validated ${resorts.length} resort file(s).`);
