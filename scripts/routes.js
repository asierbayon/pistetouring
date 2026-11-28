const round6 = (value) => Number(value.toFixed(6));

const lineFromGeometry = (geometry) => {
  if (!Array.isArray(geometry)) {
    return null;
  }
  const coordinates = [];
  for (const point of geometry) {
    if (!point || typeof point.lat !== "number" || typeof point.lon !== "number") {
      continue;
    }
    const next = [round6(point.lon), round6(point.lat)];
    const previous = coordinates[coordinates.length - 1];
    if (previous && previous[0] === next[0] && previous[1] === next[1]) {
      continue;
    }
    coordinates.push(next);
  }
  if (coordinates.length < 2) {
    return null;
  }
  return coordinates;
};

const feature = (osmType, osmId, name, resortIds, geometry) => ({
  type: "Feature",
  geometry,
  properties: {
    osm_type: osmType,
    osm_id: osmId,
    name,
    resort_ids: resortIds,
    license: "ODbL",
  },
});

const emptyCollection = (retrieved, note) => ({
  type: "FeatureCollection",
  name: "OSM piste:type=skitour in Switzerland",
  license: "© OpenStreetMap contributors, ODbL 1.0. Not licensed under CC BY 4.0.",
  retrieved,
  note,
  features: [],
});

export const buildRouteCollection = (overpass, resorts, retrieved) => {
  if (!overpass || !Array.isArray(overpass.elements)) {
    return emptyCollection(retrieved || null, "Overpass cache missing. No ascent lines were fabricated.");
  }

  const elements = overpass.elements;
  const siteWays = new Map();
  const siteRelations = new Map();

  for (const element of elements) {
    if (element.type !== "relation" || !element.tags || element.tags.site !== "piste") {
      continue;
    }
    const ways = new Set();
    const relations = new Set();
    const members = element.members || [];
    for (const member of members) {
      if (member.type === "way") {
        ways.add(member.ref);
      }
      if (member.type === "relation") {
        relations.add(member.ref);
      }
    }
    siteWays.set(element.id, ways);
    siteRelations.set(element.id, relations);
  }

  const resortsByRelation = new Map();
  for (const resort of resorts) {
    if (typeof resort.osm_site_relation_id !== "number") {
      continue;
    }
    const current = resortsByRelation.get(resort.osm_site_relation_id) || [];
    current.push(resort.id);
    resortsByRelation.set(resort.osm_site_relation_id, current);
  }

  const resortIdsFor = (siteIds) => {
    const ids = new Set();
    for (const siteId of siteIds) {
      const linked = resortsByRelation.get(siteId) || [];
      for (const id of linked) {
        ids.add(id);
      }
    }
    return [...ids].sort();
  };

  const sitesContainingWay = (wayId) => {
    const siteIds = [];
    for (const [siteId, ways] of siteWays) {
      if (ways.has(wayId)) {
        siteIds.push(siteId);
      }
    }
    return siteIds;
  };

  const sitesContainingRelation = (relationId) => {
    const siteIds = [];
    for (const [siteId, relations] of siteRelations) {
      if (relations.has(relationId)) {
        siteIds.push(siteId);
      }
    }
    return siteIds;
  };

  const wayFeatures = new Map();
  for (const element of elements) {
    if (element.type !== "way" || !element.tags || element.tags["piste:type"] !== "skitour") {
      continue;
    }
    const coordinates = lineFromGeometry(element.geometry);
    if (!coordinates) {
      continue;
    }
    const name = typeof element.tags.name === "string" ? element.tags.name : null;
    wayFeatures.set(element.id, feature(
      "way",
      element.id,
      name,
      resortIdsFor(sitesContainingWay(element.id)),
      { type: "LineString", coordinates },
    ));
  }

  for (const element of elements) {
    if (element.type !== "relation" || !element.tags || element.tags["piste:type"] !== "skitour") {
      continue;
    }
    const inherited = resortIdsFor(sitesContainingRelation(element.id));
    if (inherited.length === 0) {
      continue;
    }
    const members = element.members || [];
    for (const member of members) {
      if (member.type !== "way" || !wayFeatures.has(member.ref)) {
        continue;
      }
      const existing = wayFeatures.get(member.ref);
      const merged = new Set(existing.properties.resort_ids);
      for (const id of inherited) {
        merged.add(id);
      }
      existing.properties.resort_ids = [...merged].sort();
    }
  }

  const features = [...wayFeatures.values()];

  for (const element of elements) {
    if (element.type !== "relation" || !element.tags || element.tags["piste:type"] !== "skitour") {
      continue;
    }
    const members = element.members || [];
    const covered = members.some((member) => member.type === "way" && wayFeatures.has(member.ref));
    if (covered) {
      continue;
    }
    const lines = [];
    for (const member of members) {
      const coordinates = lineFromGeometry(member.geometry);
      if (coordinates) {
        lines.push(coordinates);
      }
    }
    if (lines.length === 0) {
      continue;
    }
    const name = typeof element.tags.name === "string" ? element.tags.name : null;
    const geometry = lines.length === 1
      ? { type: "LineString", coordinates: lines[0] }
      : { type: "MultiLineString", coordinates: lines };
    features.push(feature(
      "relation",
      element.id,
      name,
      resortIdsFor(sitesContainingRelation(element.id)),
      geometry,
    ));
  }

  features.sort((left, right) => {
    if (left.properties.osm_type === right.properties.osm_type) {
      return left.properties.osm_id - right.properties.osm_id;
    }
    if (left.properties.osm_type < right.properties.osm_type) {
      return -1;
    }
    return 1;
  });

  const collection = emptyCollection(
    retrieved || null,
    "Lines are OpenStreetMap objects tagged piste:type=skitour. resort_ids lists dataset resorts whose site=piste relation contains the object. Unlinked lines stay in this file and are not assigned by proximity.",
  );
  if (overpass.osm3s && typeof overpass.osm3s.copyright === "string") {
    collection.osm_copyright = overpass.osm3s.copyright;
  }
  if (overpass.osm3s && typeof overpass.osm3s.timestamp_osm_base === "string") {
    collection.osm_data_timestamp = overpass.osm3s.timestamp_osm_base;
  }
  collection.features = features;
  return collection;
};
