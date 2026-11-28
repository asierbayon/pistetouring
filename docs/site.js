const colors = {
  yes: "#1b7f4e",
  restricted: "#c47b00",
  no: "#b42318",
  unknown: "#5c6b7a",
};

const copy = {
  en: {
    intro: "Open records of uphill skiing on piste. A value is stored only when a cited page states it. Unknown means the page does not say.",
    language: "Language",
    search: "Name or canton",
    allowedLegend: "Allowed on piste",
    nightsLegend: "Tour nights",
    feeLegend: "Fee",
    yes: "Yes",
    restricted: "Restricted",
    no: "No",
    unknown: "Unknown",
    hasNight: "Has a sourced tour night",
    noNight: "No sourced tour night",
    free: "Free",
    ticket: "Ticket required",
    legend: "Legend",
    license: "Resort facts: CC BY 4.0. OpenStreetMap geometries: © OpenStreetMap contributors, ODbL, not CC BY 4.0. Map tiles © OpenStreetMap contributors. Leaflet 1.9.4 is vendored under the BSD 2-Clause license. This is not a live piste report.",
    empty: "No resorts match these filters. Unknown stays visible until that checkbox is cleared.",
    count: "{shown} of {total} resorts",
    selectPrompt: "Select a resort to see hours, fees, sources, the last-verified date, and any linked ascent line.",
    allowed: "Allowed",
    hours: "Hours",
    rule: "What the source says",
    fee: "Fee",
    feeDetail: "Fee detail",
    nights: "Tour nights",
    verified: "Last verified",
    notes: "Notes",
    sources: "Sources",
    coordinates: "Coordinates",
    routes: "Ascent lines",
    noRoutes: "No OpenStreetMap ascent line is linked. A line is linked only when it is a member of this resort's site=piste relation.",
    routeCount: "{count} linked OpenStreetMap line(s), © OpenStreetMap contributors, ODbL.",
    noNights: "No sourced tour night.",
    notStated: "Not stated",
    weekdays: {
      monday: "Monday",
      tuesday: "Tuesday",
      wednesday: "Wednesday",
      thursday: "Thursday",
      friday: "Friday",
      saturday: "Saturday",
      sunday: "Sunday",
    },
  },
  de: {
    intro: "Offene Angaben zum Aufsteigen auf der Piste. Ein Wert steht nur hier, wenn eine zitierte Seite ihn sagt. Unbekannt heisst: die Seite sagt es nicht.",
    language: "Sprache",
    search: "Name oder Kanton",
    allowedLegend: "Aufstieg auf der Piste",
    nightsLegend: "Tourenabende",
    feeLegend: "Gebühr",
    yes: "Ja",
    restricted: "Eingeschränkt",
    no: "Nein",
    unknown: "Unbekannt",
    hasNight: "Mit belegtem Tourenabend",
    noNight: "Ohne belegten Tourenabend",
    free: "Kostenlos",
    ticket: "Ticket nötig",
    legend: "Legende",
    license: "Fakten: CC BY 4.0. OpenStreetMap-Geometrien: © OpenStreetMap-Mitwirkende, ODbL, nicht CC BY 4.0. Kartenkacheln © OpenStreetMap-Mitwirkende. Leaflet 1.9.4 liegt unter der BSD-2-Clause-Lizenz bei. Das ist kein aktueller Pistenbericht.",
    empty: "Keine Gebiete passen zu diesen Filtern. Unbekannt bleibt sichtbar, bis das Kästchen leer ist.",
    count: "{shown} von {total} Gebieten",
    selectPrompt: "Gebiet wählen, um Zeiten, Gebühren, Quellen, das Prüfdatum und eine verknüpfte Aufstiegslinie zu sehen.",
    allowed: "Erlaubt",
    hours: "Zeiten",
    rule: "Was die Quelle sagt",
    fee: "Gebühr",
    feeDetail: "Zur Gebühr",
    nights: "Tourenabende",
    verified: "Zuletzt geprüft",
    notes: "Hinweise",
    sources: "Quellen",
    coordinates: "Koordinaten",
    routes: "Aufstiegslinien",
    noRoutes: "Keine OpenStreetMap-Aufstiegslinie ist verknüpft. Verknüpft wird nur, was Mitglied der site=piste-Relation dieses Gebiets ist.",
    routeCount: "{count} verknüpfte OpenStreetMap-Linie(n), © OpenStreetMap-Mitwirkende, ODbL.",
    noNights: "Kein belegter Tourenabend.",
    notStated: "Nicht angegeben",
    weekdays: {
      monday: "Montag",
      tuesday: "Dienstag",
      wednesday: "Mittwoch",
      thursday: "Donnerstag",
      friday: "Freitag",
      saturday: "Samstag",
      sunday: "Sonntag",
    },
  },
};

const atlas = window.PISTETOURING_ATLAS;
const resorts = (atlas && atlas.resorts ? atlas.resorts : []).slice().sort((left, right) => {
  return left.name.localeCompare(right.name, "de");
});
const routeFeatures = atlas && atlas.routes && atlas.routes.features ? atlas.routes.features : [];

const filters = {
  allowed: new Set(["yes", "restricted", "no", "unknown"]),
  nights: new Set(["yes", "no"]),
  fee: new Set(["free", "ticket", "unknown"]),
  query: "",
};

let language = "en";
let selectedId = null;

const text = (key) => copy[language][key];

const hasSourcedNight = (resort) => {
  const nights = resort.tour_nights || [];
  for (const night of nights) {
    if (!night || typeof night.source_url !== "string" || night.source_url.length === 0) {
      continue;
    }
    const hasDate = typeof night.date === "string" && night.date.length > 0;
    const hasWeekday = typeof night.weekday === "string" && night.weekday.length > 0;
    if (hasDate || hasWeekday) {
      return true;
    }
  }
  return false;
};

const matchesQuery = (resort) => {
  if (filters.query.length === 0) {
    return true;
  }
  const haystack = `${resort.name} ${resort.canton}`.toLowerCase();
  return haystack.includes(filters.query);
};

const matchesFilters = (resort) => {
  if (!filters.allowed.has(resort.allowed)) {
    return false;
  }
  if (!filters.fee.has(resort.fee)) {
    return false;
  }
  const nightKey = hasSourcedNight(resort) ? "yes" : "no";
  if (!filters.nights.has(nightKey)) {
    return false;
  }
  return matchesQuery(resort);
};

const visibleResorts = () => resorts.filter(matchesFilters);

const fillTemplate = (template, values) => {
  let result = template;
  for (const key of Object.keys(values)) {
    result = result.replace(`{${key}}`, String(values[key]));
  }
  return result;
};

const applyLanguage = () => {
  document.documentElement.lang = language;
  const nodes = document.querySelectorAll("[data-i18n]");
  for (const node of nodes) {
    const key = node.getAttribute("data-i18n");
    node.textContent = text(key);
  }
};

const map = L.map("map", { scrollWheelZoom: true }).setView([46.8, 8.23], 8);
L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
  maxZoom: 17,
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
}).addTo(map);
const pointLayer = L.layerGroup().addTo(map);
const routeLayer = L.featureGroup().addTo(map);

const selectedResort = () => {
  for (const resort of resorts) {
    if (resort.id === selectedId) {
      return resort;
    }
  }
  return null;
};

const routesFor = (resortId) => {
  return routeFeatures.filter((feature) => {
    const ids = feature.properties && feature.properties.resort_ids ? feature.properties.resort_ids : [];
    return ids.includes(resortId);
  });
};

const drawRoutes = (resortId) => {
  routeLayer.clearLayers();
  const features = routesFor(resortId);
  if (features.length === 0) {
    return;
  }
  L.geoJSON({ type: "FeatureCollection", features }, {
    style: {
      color: "#1d4e89",
      weight: 4,
      opacity: 0.9,
    },
  }).addTo(routeLayer);
};

const handleSelect = (resortId) => {
  selectedId = resortId;
  const resort = selectedResort();
  drawRoutes(resortId);
  if (!resort) {
    render();
    return;
  }
  const point = [resort.coordinates.lat, resort.coordinates.lon];
  const routeBounds = routeLayer.getBounds();
  if (routeBounds.isValid()) {
    routeBounds.extend(point);
    map.fitBounds(routeBounds, { padding: [24, 24], maxZoom: 14 });
  } else {
    map.setView(point, Math.max(map.getZoom(), 12));
  }
  render();
};

const markerOptions = (resort) => {
  const selected = resort.id === selectedId;
  return {
    radius: selected ? 10 : 7,
    color: selected ? "#10261c" : "#ffffff",
    weight: selected ? 3 : 2,
    fillColor: colors[resort.allowed] || colors.unknown,
    fillOpacity: 0.95,
  };
};

const drawPoints = (shown) => {
  pointLayer.clearLayers();
  for (const resort of shown) {
    const marker = L.circleMarker([resort.coordinates.lat, resort.coordinates.lon], markerOptions(resort));
    marker.bindTooltip(`${resort.name} (${resort.canton})`);
    marker.on("click", () => {
      handleSelect(resort.id);
    });
    marker.addTo(pointLayer);
  }
};

const appendFact = (list, label, value) => {
  const term = document.createElement("dt");
  term.textContent = label;
  const detail = document.createElement("dd");
  if (value instanceof Node) {
    detail.append(value);
  } else {
    detail.textContent = value;
  }
  list.append(term, detail);
};

const badge = (kind, label) => {
  const node = document.createElement("span");
  node.className = `badge allowed-${kind}`;
  node.textContent = label;
  return node;
};

const statedOrUnknown = (value) => {
  if (typeof value === "string" && value.length > 0) {
    return value;
  }
  return text("notStated");
};

const nightLabel = (night) => {
  const parts = [];
  if (night.date) {
    parts.push(night.date);
  }
  if (night.weekday && copy[language].weekdays[night.weekday]) {
    parts.push(copy[language].weekdays[night.weekday]);
  }
  if (night.start_time || night.end_time) {
    parts.push(`${night.start_time || "–"}–${night.end_time || "–"}`);
  }
  if (night.valid_from || night.valid_until) {
    parts.push(`${night.valid_from || "…"} – ${night.valid_until || "…"}`);
  }
  if (parts.length === 0) {
    return text("notStated");
  }
  return parts.join(", ");
};

const renderNights = (resort) => {
  const list = document.createElement("ul");
  list.className = "night";
  const nights = resort.tour_nights || [];
  if (nights.length === 0) {
    const item = document.createElement("li");
    item.textContent = text("noNights");
    list.append(item);
    return list;
  }
  for (const night of nights) {
    const item = document.createElement("li");
    const heading = document.createElement("strong");
    heading.textContent = nightLabel(night);
    item.append(heading);
    const summary = document.createElement("p");
    summary.textContent = night.summary || text("notStated");
    item.append(summary);
    if (night.source_url) {
      const link = document.createElement("a");
      link.href = night.source_url;
      link.textContent = night.source_url;
      link.rel = "noreferrer";
      item.append(link);
    }
    list.append(item);
  }
  return list;
};

const renderSources = (resort) => {
  const list = document.createElement("ul");
  list.className = "sources";
  const sources = resort.sources || [];
  if (sources.length === 0) {
    const item = document.createElement("li");
    item.textContent = text("unknown");
    list.append(item);
    return list;
  }
  for (const source of sources) {
    const item = document.createElement("li");
    const link = document.createElement("a");
    link.href = source.url;
    link.textContent = source.title || source.url;
    link.rel = "noreferrer";
    item.append(link);
    const accessed = document.createElement("span");
    accessed.textContent = ` (${source.accessed || text("unknown")})`;
    item.append(accessed);
    list.append(item);
  }
  return list;
};

const renderDetail = () => {
  const panel = document.getElementById("resort-detail");
  panel.replaceChildren();
  const resort = selectedResort();
  const shown = visibleResorts();
  const stillVisible = resort && shown.some((item) => item.id === resort.id);
  if (!resort || !stillVisible) {
    const prompt = document.createElement("p");
    prompt.className = "placeholder";
    prompt.textContent = text("selectPrompt");
    panel.append(prompt);
    return;
  }
  const title = document.createElement("h2");
  title.textContent = `${resort.name} (${resort.canton})`;
  panel.append(title);
  const feeTone = (fee) => {
    if (fee === "free") {
      return "yes";
    }
    if (fee === "ticket") {
      return "restricted";
    }
    return "unknown";
  };
  const facts = document.createElement("dl");
  appendFact(facts, text("allowed"), badge(resort.allowed || "unknown", text(resort.allowed || "unknown")));
  appendFact(facts, text("rule"), statedOrUnknown(resort.allowed_summary));
  appendFact(facts, text("hours"), statedOrUnknown(resort.allowed_hours));
  appendFact(facts, text("fee"), badge(feeTone(resort.fee), text(resort.fee || "unknown")));
  appendFact(facts, text("feeDetail"), statedOrUnknown(resort.fee_summary));
  appendFact(facts, text("verified"), resort.last_verified || text("unknown"));
  panel.append(facts);
  const nightHeading = document.createElement("h3");
  nightHeading.textContent = text("nights");
  panel.append(nightHeading, renderNights(resort));
  const routeHeading = document.createElement("h3");
  routeHeading.textContent = text("routes");
  const routeNote = document.createElement("p");
  const linked = routesFor(resort.id);
  if (linked.length === 0) {
    routeNote.textContent = text("noRoutes");
  } else {
    routeNote.textContent = fillTemplate(text("routeCount"), { count: linked.length });
  }
  panel.append(routeHeading, routeNote);
  const noteHeading = document.createElement("h3");
  noteHeading.textContent = text("notes");
  const notes = document.createElement("p");
  notes.textContent = resort.notes || text("unknown");
  panel.append(noteHeading, notes);
  const sourceHeading = document.createElement("h3");
  sourceHeading.textContent = text("sources");
  panel.append(sourceHeading, renderSources(resort));
  const coordinate = document.createElement("p");
  const coordinateLink = document.createElement("a");
  coordinateLink.href = resort.coordinates.source_url;
  coordinateLink.rel = "noreferrer";
  coordinateLink.textContent = text("coordinates");
  coordinate.append(coordinateLink);
  const coordinateNote = document.createElement("span");
  coordinateNote.textContent = ` — ${resort.coordinates.source_note} (${resort.coordinates.license})`;
  coordinate.append(coordinateNote);
  panel.append(coordinate);
};

const renderList = (shown) => {
  const list = document.getElementById("resort-list");
  list.replaceChildren();
  for (const resort of shown) {
    const item = document.createElement("li");
    const button = document.createElement("button");
    button.type = "button";
    button.className = "resort-button";
    if (resort.id === selectedId) {
      button.classList.add("is-selected");
    }
    button.style.borderLeftColor = colors[resort.allowed] || colors.unknown;
    button.setAttribute("aria-pressed", resort.id === selectedId ? "true" : "false");
    const name = document.createElement("span");
    name.textContent = resort.name;
    const meta = document.createElement("span");
    meta.className = "meta";
    meta.textContent = `${resort.canton} · ${text(resort.allowed || "unknown")} · ${text(resort.fee || "unknown")}`;
    button.append(name, meta);
    button.addEventListener("click", () => {
      handleSelect(resort.id);
    });
    item.append(button);
    list.append(item);
  }
};

const renderStatus = (shown) => {
  const status = document.getElementById("atlas-status");
  status.textContent = fillTemplate(text("count"), { shown: shown.length, total: resorts.length });
  const empty = document.getElementById("empty-state");
  if (shown.length === 0) {
    empty.hidden = false;
    empty.textContent = text("empty");
    return;
  }
  empty.hidden = true;
  empty.textContent = "";
};

const render = () => {
  applyLanguage();
  const shown = visibleResorts();
  if (selectedId && !shown.some((resort) => resort.id === selectedId)) {
    selectedId = null;
    routeLayer.clearLayers();
  }
  drawPoints(shown);
  renderStatus(shown);
  renderList(shown);
  renderDetail();
};

const readChecked = (name) => {
  const boxes = document.querySelectorAll(`input[name="${name}"]`);
  const selected = new Set();
  for (const box of boxes) {
    if (box.checked) {
      selected.add(box.value);
    }
  }
  return selected;
};

const handleFilterChange = () => {
  filters.allowed = readChecked("allowed");
  filters.nights = readChecked("nights");
  filters.fee = readChecked("fee");
  const query = document.getElementById("name-query");
  filters.query = query.value.trim().toLowerCase();
  render();
};

const handleLanguageChange = (event) => {
  const input = event.target;
  if (!input || input.name !== "language") {
    return;
  }
  language = input.value === "de" ? "de" : "en";
  render();
};

document.getElementById("filters").addEventListener("change", handleFilterChange);
document.getElementById("filters").addEventListener("input", handleFilterChange);
document.getElementById("filters").addEventListener("change", handleLanguageChange);

if (resorts.length > 0) {
  const bounds = L.latLngBounds(resorts.map((resort) => [resort.coordinates.lat, resort.coordinates.lon]));
  map.fitBounds(bounds, { padding: [20, 20] });
}

render();
