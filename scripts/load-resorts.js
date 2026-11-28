import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { parseDocument } from "yaml";
import { checkResort, createValidator } from "./checks.js";

export const parseResortYaml = (text, filename) => {
  const doc = parseDocument(text, { uniqueKeys: true, strict: true });
  if (doc.errors.length > 0) {
    const errors = doc.errors.map((error) => `${filename}: ${error.message}`);
    return { resort: null, errors };
  }
  const resort = doc.toJS({ maxAliasCount: 0 });
  if (resort === null || resort === undefined) {
    return { resort: null, errors: [`${filename}: empty document.`] };
  }
  return { resort, errors: [] };
};

export const loadResortDirectory = (directory) => {
  const errors = [];
  const resorts = [];
  let names = [];
  try {
    names = readdirSync(directory);
  } catch (error) {
    return { resorts, errors: [`Cannot read ${directory}: ${error.message}`] };
  }

  const files = names.filter((name) => name.endsWith(".yaml") || name.endsWith(".yml")).sort();
  const validate = createValidator();
  const seen = new Set();

  for (const name of files) {
    const text = readFileSync(path.join(directory, name), "utf8");
    const parsed = parseResortYaml(text, name);
    if (parsed.errors.length > 0) {
      errors.push(...parsed.errors);
      continue;
    }

    const resort = parsed.resort;
    const resortErrors = checkResort(resort, validate);
    const stem = name.replace(/\.ya?ml$/, "");
    if (!resort.id) {
      resortErrors.push("id is missing.");
    } else if (resort.id !== stem) {
      resortErrors.push(`id must match the file name (${stem}).`);
    }
    if (resort.id && seen.has(resort.id)) {
      resortErrors.push(`duplicate id ${resort.id}.`);
    }
    if (resort.id) {
      seen.add(resort.id);
    }

    if (resortErrors.length > 0) {
      for (const resortError of resortErrors) {
        errors.push(`${name}: ${resortError}`);
      }
      continue;
    }
    resorts.push(resort);
  }

  return { resorts, errors };
};
