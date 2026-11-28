import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { repoRoot } from "./checks.js";

const queryPath = path.join(repoRoot, "data", "overpass", "sites-and-skitour.overpassql");
const outputPath = path.join(repoRoot, "data", "overpass", "sites-and-skitour.json");
const retrievedPath = path.join(repoRoot, "data", "overpass", "retrieved.txt");

const query = readFileSync(queryPath, "utf8");
const response = await fetch("https://overpass-api.de/api/interpreter", {
  method: "POST",
  headers: {
    "Content-Type": "text/plain",
    "User-Agent": "Pistentouren-Atlas-CH/1.0 (https://github.com/asierbayon/pistetouring)",
  },
  body: query,
  signal: AbortSignal.timeout(200000),
});

if (!response.ok) {
  console.error(`Overpass HTTP ${response.status}`);
  process.exit(1);
}

const text = await response.text();
JSON.parse(text);
writeFileSync(outputPath, text.endsWith("\n") ? text : `${text}\n`);
const today = new Date().toISOString().slice(0, 10);
writeFileSync(retrievedPath, `${today}\n`);
console.log(`Wrote ${outputPath} (${today}).`);
