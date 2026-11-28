import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildIcal, isSourcedTourNight } from "./ical.js";
import { loadResortDirectory } from "./load-resorts.js";
import { repoRoot } from "./checks.js";
import { buildRouteCollection } from "./routes.js";

const pretty = (value) => `${JSON.stringify(value, null, 2)}\n`;

const countBy = (resorts, key, values) => {
  const counts = {};
  for (const value of values) {
    counts[value] = 0;
  }
  for (const resort of resorts) {
    counts[resort[key]] += 1;
  }
  return counts;
};

export const buildArtifacts = ({ resorts, overpass, retrieved }) => {
  const sorted = [...resorts].sort((left, right) => left.id.localeCompare(right.id));
  const routes = buildRouteCollection(overpass, sorted, retrieved || null);
  const linkedIds = new Set();
  for (const feature of routes.features) {
    for (const id of feature.properties.resort_ids) {
      linkedIds.add(id);
    }
  }

  const withTourNight = sorted.filter((resort) => (resort.tour_nights || []).some(isSourcedTourNight)).length;
  const stats = {
    resorts: sorted.length,
    allowed: countBy(sorted, "allowed", ["yes", "no", "restricted", "unknown"]),
    fee: countBy(sorted, "fee", ["free", "ticket", "unknown"]),
    with_sourced_tour_night: withTourNight,
    with_linked_ascent_route: linkedIds.size,
    ascent_route_features: routes.features.length,
    linked_ascent_route_features: routes.features.filter((feature) => feature.properties.resort_ids.length > 0).length,
    overpass_retrieved: retrieved || null,
    osm_data_timestamp: routes.osm_data_timestamp || null,
  };

  const resortsDocument = {
    name: "Pistentouren-Atlas CH",
    license: {
      facts: "CC BY 4.0",
      openstreetmap: "Coordinates taken from OpenStreetMap and all ascent geometries are © OpenStreetMap contributors, ODbL 1.0, and are not CC BY 4.0.",
    },
    resorts: sorted,
  };

  const points = {
    type: "FeatureCollection",
    name: "Pistentouren-Atlas CH resorts",
    license: {
      facts: "CC BY 4.0",
      geometries: "Each point uses coordinate_license. ODbL means the point geometry is © OpenStreetMap contributors and is not CC BY 4.0.",
    },
    features: sorted.map((resort) => ({
      type: "Feature",
      geometry: {
        type: "Point",
        coordinates: [resort.coordinates.lon, resort.coordinates.lat],
      },
      properties: {
        id: resort.id,
        name: resort.name,
        canton: resort.canton,
        allowed: resort.allowed,
        fee: resort.fee,
        has_tour_night: (resort.tour_nights || []).some(isSourcedTourNight),
        last_verified: resort.last_verified,
        coordinate_license: resort.coordinates.license,
        coordinate_source_url: resort.coordinates.source_url,
        website: resort.website,
      },
    })),
  };

  const atlas = { stats, resorts: sorted, routes };
  const atlasJs = [
    "/* Pistentouren-Atlas CH generated data.",
    "   Resort facts: CC BY 4.0.",
    "   OpenStreetMap geometries: © OpenStreetMap contributors, ODbL. Not CC BY 4.0.",
    "*/",
    `window.PISTETOURING_ATLAS = ${JSON.stringify(atlas, null, 2)};`,
    "",
  ].join("\n");

  return {
    stats,
    files: {
      "docs/data/resorts.json": pretty(resortsDocument),
      "docs/data/resorts.geojson": pretty(points),
      "docs/data/ascent-routes.geojson": pretty(routes),
      "docs/data/tour-nights.ics": buildIcal(sorted),
      "docs/data/stats.json": pretty(stats),
      "docs/data/atlas.js": atlasJs,
    },
  };
};

const readOverpass = (root) => {
  const jsonPath = path.join(root, "data", "overpass", "sites-and-skitour.json");
  const retrievedPath = path.join(root, "data", "overpass", "retrieved.txt");
  let overpass = null;
  let retrieved = null;
  try {
    overpass = JSON.parse(readFileSync(jsonPath, "utf8"));
  } catch (error) {
    if (error.code !== "ENOENT") {
      throw error;
    }
  }
  try {
    retrieved = readFileSync(retrievedPath, "utf8").trim();
  } catch (error) {
    if (error.code !== "ENOENT") {
      throw error;
    }
  }
  return { overpass, retrieved };
};

export const buildFromDisk = (root) => {
  const directory = path.join(root, "data", "resorts");
  const loaded = loadResortDirectory(directory);
  if (loaded.errors.length > 0) {
    const error = new Error(loaded.errors.join("\n"));
    error.errors = loaded.errors;
    throw error;
  }
  const cache = readOverpass(root);
  return buildArtifacts({
    resorts: loaded.resorts,
    overpass: cache.overpass,
    retrieved: cache.retrieved,
  });
};

const writeArtifacts = (root, artifacts) => {
  const names = Object.keys(artifacts.files).sort();
  for (const name of names) {
    const fullPath = path.join(root, name);
    mkdirSync(path.dirname(fullPath), { recursive: true });
    writeFileSync(fullPath, artifacts.files[name]);
  }
};

const invokedDirectly = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (invokedDirectly) {
  try {
    const artifacts = buildFromDisk(repoRoot);
    writeArtifacts(repoRoot, artifacts);
    console.log(`Built ${artifacts.stats.resorts} resort(s) and ${artifacts.stats.ascent_route_features} ascent feature(s).`);
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
