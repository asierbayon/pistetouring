import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { checkResort, createValidator } from "./checks.js";
import { loadResortDirectory } from "./load-resorts.js";

const baseResort = () => ({
  id: "example-alp",
  name: "Example Alp",
  canton: "VS",
  website: null,
  coordinates: {
    lat: 46.02,
    lon: 7.75,
    source_url: "https://www.openstreetmap.org/relation/1",
    source_note: "OpenStreetMap relation 1, retrieved via Overpass on 2026-11-28.",
    license: "ODbL",
  },
  allowed: "unknown",
  allowed_summary: null,
  allowed_hours: null,
  fee: "unknown",
  fee_summary: null,
  tour_nights: [],
  osm_site_relation_id: null,
  sources: [
    {
      url: "https://www.openstreetmap.org/relation/1",
      title: "OpenStreetMap relation 1",
      accessed: "2026-11-28",
      supports: ["name", "canton", "coordinates"],
    },
  ],
  notes: "No resort or destination page stating a piste-touring rule was opened for this example.",
  last_verified: "2026-11-28",
});

test("schema rejects a resort missing sources", () => {
  const validate = createValidator();
  const resort = baseResort();
  delete resort.sources;
  const errors = checkResort(resort, validate);
  assert.ok(errors.length > 0);
  assert.match(errors.join("\n"), /sources/);
});

test("a sourced unknown resort passes", () => {
  const validate = createValidator();
  const errors = checkResort(baseResort(), validate);
  assert.deepEqual(errors, []);
});

test("allowed status without a supporting source is rejected", () => {
  const validate = createValidator();
  const resort = baseResort();
  resort.allowed = "yes";
  resort.allowed_summary = "The resort page says uphill travel is allowed during operating hours.";
  const errors = checkResort(resort, validate);
  assert.match(errors.join("\n"), /support allowed/);
});

test("a tour night whose source URL is not cited is rejected", () => {
  const validate = createValidator();
  const resort = baseResort();
  resort.tour_nights.push({
    date: null,
    weekday: "thursday",
    start_time: "17:00",
    end_time: "21:00",
    valid_from: null,
    valid_until: null,
    summary: "Thursday evening on a named piste.",
    source_url: "https://example.com/rules",
  });
  const errors = checkResort(resort, validate);
  assert.match(errors.join("\n"), /source_url must be listed/);
});

test("YAML files in a directory must match the schema", () => {
  const directory = mkdtempSync(path.join(tmpdir(), "pistetouring-"));
  const resort = baseResort();
  writeFileSync(path.join(directory, "example-alp.yaml"), JSON.stringify(resort), "utf8");
  const loaded = loadResortDirectory(directory);
  assert.deepEqual(loaded.errors, []);
  assert.equal(loaded.resorts.length, 1);

  const broken = baseResort();
  delete broken.sources;
  writeFileSync(path.join(directory, "example-alp.yaml"), JSON.stringify(broken), "utf8");
  const again = loadResortDirectory(directory);
  assert.ok(again.errors.length > 0);
});
