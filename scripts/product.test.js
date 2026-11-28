import assert from "node:assert/strict";
import test from "node:test";
import { buildArtifacts } from "./build.js";
import { buildIcal, firstWeekdayOnOrAfter, isSourcedTourNight, zurichLocalToUtcStamp } from "./ical.js";
import { buildRouteCollection } from "./routes.js";

const resort = (overrides) => ({
  id: "quiet-alp",
  name: "Quiet Alp",
  canton: "VS",
  website: null,
  coordinates: {
    lat: 46.02,
    lon: 7.75,
    source_url: "https://www.openstreetmap.org/relation/1",
    source_note: "OpenStreetMap relation 1.",
    license: "ODbL",
  },
  allowed: "unknown",
  allowed_summary: null,
  allowed_hours: null,
  fee: "unknown",
  fee_summary: null,
  tour_nights: [],
  osm_site_relation_id: null,
  sources: [],
  notes: "Fixture resort for the calendar and build tests only.",
  last_verified: "2026-11-28",
  ...overrides,
});

test("iCal contains only sourced tour nights", () => {
  const sourced = resort({
    id: "thursday-alp",
    name: "Thursday Alp",
    tour_nights: [
      {
        date: null,
        weekday: "thursday",
        start_time: "17:00",
        end_time: "21:00",
        valid_from: null,
        valid_until: null,
        summary: "Thursday evening on piste 4.",
        source_url: "https://example.com/thursday",
      },
      {
        date: null,
        weekday: "friday",
        start_time: null,
        end_time: null,
        valid_from: null,
        valid_until: null,
        summary: "Dropped because it has no source URL.",
        source_url: "",
      },
      {
        date: null,
        weekday: null,
        start_time: "18:00",
        end_time: "20:00",
        valid_from: null,
        valid_until: null,
        summary: "Dropped because it has no date or weekday.",
        source_url: "https://example.com/thursday",
      },
    ],
  });
  const quiet = resort({ id: "quiet-alp", name: "Quiet Alp" });
  const dated = resort({
    id: "dated-alp",
    name: "Dated Alp",
    tour_nights: [
      {
        date: "2026-12-22",
        weekday: null,
        start_time: "16:00",
        end_time: "21:00",
        valid_from: null,
        valid_until: null,
        summary: "One published evening.",
        source_url: "https://example.com/dated",
      },
    ],
  });

  assert.equal(isSourcedTourNight(sourced.tour_nights[0]), true);
  assert.equal(isSourcedTourNight(sourced.tour_nights[1]), false);
  assert.equal(isSourcedTourNight(sourced.tour_nights[2]), false);

  const ical = buildIcal([quiet, sourced, dated]);
  assert.match(ical, /Thursday Alp/);
  assert.match(ical, /https:\/\/example.com\/thursday/);
  assert.match(ical, /Dated Alp/);
  assert.doesNotMatch(ical, /Quiet Alp/);
  assert.doesNotMatch(ical, /Dropped because/);
  assert.equal(ical.split("BEGIN:VEVENT").length - 1, 2);
  assert.match(ical, /season start/);
});

test("weekday anchor and Zurich winter time stay deterministic", () => {
  assert.equal(firstWeekdayOnOrAfter("2026-11-28", "thursday"), "2026-12-03");
  assert.equal(zurichLocalToUtcStamp("2026-12-22", "21:00"), "20261222T200000Z");
  assert.equal(zurichLocalToUtcStamp("2026-07-15", "12:00"), "20260715T100000Z");
});

test("ascent routes link only through the site relation", () => {
  const overpass = {
    elements: [
      {
        type: "relation",
        id: 10,
        tags: { site: "piste", name: "Linked Alp" },
        members: [{ type: "way", ref: 5, role: "" }],
      },
      {
        type: "way",
        id: 5,
        tags: { "piste:type": "skitour", name: "Inside" },
        geometry: [{ lat: 46.5, lon: 8.1 }, { lat: 46.51, lon: 8.11 }],
      },
      {
        type: "way",
        id: 6,
        tags: { "piste:type": "skitour", name: "Outside" },
        geometry: [{ lat: 46.2, lon: 7.2 }, { lat: 46.21, lon: 7.21 }],
      },
    ],
  };
  const collection = buildRouteCollection(overpass, [
    resort({ id: "linked-alp", osm_site_relation_id: 10 }),
  ], "2026-11-28");
  const inside = collection.features.find((item) => item.properties.osm_id === 5);
  const outside = collection.features.find((item) => item.properties.osm_id === 6);
  assert.deepEqual(inside.properties.resort_ids, ["linked-alp"]);
  assert.deepEqual(outside.properties.resort_ids, []);
  assert.equal(inside.properties.license, "ODbL");
});

test("build output is deterministic", () => {
  const input = {
    resorts: [resort({ id: "b-alp", name: "B Alp" }), resort({ id: "a-alp", name: "A Alp" })],
    overpass: { elements: [] },
    retrieved: "2026-11-28",
  };
  const first = buildArtifacts(input);
  const second = buildArtifacts(input);
  assert.deepEqual(first.files, second.files);
  assert.deepEqual(first.stats.allowed, { yes: 0, no: 0, restricted: 0, unknown: 2 });
  const parsed = JSON.parse(first.files["docs/data/resorts.json"]);
  assert.deepEqual(parsed.resorts.map((item) => item.id), ["a-alp", "b-alp"]);
});
