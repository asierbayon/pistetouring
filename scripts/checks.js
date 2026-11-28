import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Ajv from "ajv";
import addFormats from "ajv-formats";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export const repoRoot = root;

const TIME_PATTERN = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

export const createValidator = () => {
  const schemaPath = path.join(root, "schema", "resort.schema.json");
  const schema = JSON.parse(readFileSync(schemaPath, "utf8"));
  const ajv = new Ajv({ allErrors: true, strict: false });
  addFormats(ajv);
  return ajv.compile(schema);
};

const supports = (resort, key) => {
  if (!Array.isArray(resort.sources)) {
    return false;
  }
  for (const source of resort.sources) {
    if (!source || !Array.isArray(source.supports)) {
      continue;
    }
    if (source.supports.includes(key)) {
      return true;
    }
  }
  return false;
};

const pushTimeError = (errors, label, value) => {
  if (value === null) {
    return;
  }
  if (typeof value !== "string" || !TIME_PATTERN.test(value)) {
    errors.push(`${label} must be HH:MM or null.`);
  }
};

export const checkResort = (resort, validate) => {
  const errors = [];
  if (!resort || typeof resort !== "object" || Array.isArray(resort)) {
    errors.push("Resort must be a JSON object.");
    return errors;
  }

  const valid = validate(resort);
  if (!valid) {
    const schemaErrors = validate.errors || [];
    for (const error of schemaErrors) {
      const where = error.instancePath || "(root)";
      errors.push(`${where} ${error.message}`);
    }
    return errors;
  }

  const urls = new Set();
  for (const source of resort.sources) {
    if (urls.has(source.url)) {
      errors.push(`Duplicate source URL ${source.url}.`);
    }
    urls.add(source.url);
  }

  if (!supports(resort, "name") || !supports(resort, "canton") || !supports(resort, "coordinates")) {
    errors.push("Sources must cover name, canton, and coordinates.");
  }

  if (!urls.has(resort.coordinates.source_url)) {
    errors.push("coordinates.source_url must be listed in sources.");
  } else if (!supports(resort, "coordinates")) {
    errors.push("A source must support coordinates.");
  }

  const coordinateHost = resort.coordinates.source_url;
  const fromOsm = coordinateHost.includes("openstreetmap.org");
  if (fromOsm && resort.coordinates.license !== "ODbL") {
    errors.push("OpenStreetMap coordinates must use license ODbL.");
  }
  if (!fromOsm && resort.coordinates.license === "ODbL") {
    errors.push("license ODbL is only for an OpenStreetMap coordinate source.");
  }

  if (typeof resort.website === "string" && !urls.has(resort.website)) {
    errors.push("website must also appear in sources.");
  }

  if (resort.allowed === "unknown") {
    if (resort.allowed_summary !== null || resort.allowed_hours !== null) {
      errors.push("unknown allowed status cannot carry a summary or hours.");
    }
  } else if (!supports(resort, "allowed")) {
    errors.push("A source must support allowed when it is not unknown.");
  }

  if (resort.allowed_hours !== null) {
    if (!supports(resort, "hours")) {
      errors.push("A source must support hours when allowed_hours is set.");
    }
    if (resort.allowed !== "yes" && resort.allowed !== "restricted") {
      errors.push("allowed_hours requires allowed to be yes or restricted.");
    }
  }

  if (resort.fee === "unknown") {
    if (resort.fee_summary !== null) {
      errors.push("unknown fee cannot carry a fee summary.");
    }
  } else if (!supports(resort, "fee")) {
    errors.push("A source must support fee when it is not unknown.");
  }

  const accessed = resort.sources.map((source) => source.accessed);
  if (!accessed.includes(resort.last_verified)) {
    errors.push("last_verified must equal the accessed date of a cited source.");
  }

  if (typeof resort.osm_site_relation_id === "number") {
    const idText = String(resort.osm_site_relation_id);
    const cited = `${resort.coordinates.source_url} ${resort.coordinates.source_note}`;
    if (!cited.includes(idText)) {
      errors.push("osm_site_relation_id must appear in the coordinate source URL or note.");
    }
  }

  resort.tour_nights.forEach((night, index) => {
    const label = `tour_nights[${index}]`;
    const hasDate = typeof night.date === "string";
    const hasWeekday = typeof night.weekday === "string";
    if (hasDate === hasWeekday) {
      errors.push(`${label} needs exactly one of date or weekday.`);
    }
    if (!urls.has(night.source_url)) {
      errors.push(`${label}.source_url must be listed in sources.`);
    }
    const nightSource = resort.sources.find((source) => source.url === night.source_url);
    if (nightSource && !nightSource.supports.includes("tour_nights")) {
      errors.push(`${label} source must support tour_nights.`);
    }
    pushTimeError(errors, `${label}.start_time`, night.start_time);
    pushTimeError(errors, `${label}.end_time`, night.end_time);
    if (typeof night.start_time === "string" && typeof night.end_time === "string") {
      if (night.end_time <= night.start_time) {
        errors.push(`${label} end_time must be later than start_time on the same day.`);
      }
    }
    if (hasDate) {
      if (night.valid_from !== null || night.valid_until !== null) {
        errors.push(`${label} uses a single date, so valid_from and valid_until must be null.`);
      }
    }
    if (typeof night.valid_from === "string" && typeof night.valid_until === "string") {
      if (night.valid_until < night.valid_from) {
        errors.push(`${label} valid_until is before valid_from.`);
      }
    }
  });

  return errors;
};
