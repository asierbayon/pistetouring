const statusLabel = (value) => {
  if (value === "yes") {
    return "Yes";
  }
  if (value === "no") {
    return "No";
  }
  if (value === "restricted") {
    return "Restricted";
  }
  if (value === "free") {
    return "Free";
  }
  if (value === "ticket") {
    return "Ticket required";
  }
  return "Unknown";
};

const sourcedNightCount = (resort) => {
  const nights = resort.tour_nights || [];
  let count = 0;
  for (const night of nights) {
    if (!night || typeof night.source_url !== "string" || night.source_url.length === 0) {
      continue;
    }
    const hasDate = typeof night.date === "string" && night.date.length > 0;
    const hasWeekday = typeof night.weekday === "string" && night.weekday.length > 0;
    if (hasDate || hasWeekday) {
      count += 1;
    }
  }
  return count;
};

const appendRow = (list, label, valueNode) => {
  const term = document.createElement("dt");
  term.textContent = label;
  const detail = document.createElement("dd");
  detail.append(valueNode);
  list.append(term, detail);
};

const renderResort = (resort) => {
  const article = document.createElement("article");
  article.className = "resort";
  const title = document.createElement("h2");
  title.textContent = `${resort.name} (${resort.canton})`;
  article.append(title);

  const list = document.createElement("dl");
  const allowed = document.createElement("span");
  allowed.className = `badge allowed-${resort.allowed || "unknown"}`;
  allowed.textContent = statusLabel(resort.allowed);
  appendRow(list, "Allowed", allowed);

  const fee = document.createElement("span");
  fee.className = "badge allowed-unknown";
  if (resort.fee === "free") {
    fee.className = "badge allowed-yes";
  }
  if (resort.fee === "ticket") {
    fee.className = "badge allowed-restricted";
  }
  fee.textContent = statusLabel(resort.fee);
  appendRow(list, "Fee", fee);

  const nights = document.createElement("span");
  nights.textContent = String(sourcedNightCount(resort));
  appendRow(list, "Tour nights", nights);

  const verified = document.createElement("span");
  verified.textContent = resort.last_verified || "Unknown";
  appendRow(list, "Last verified", verified);

  const notes = document.createElement("span");
  notes.textContent = resort.notes || "Unknown";
  appendRow(list, "Notes", notes);

  const sources = document.createElement("ul");
  for (const source of resort.sources || []) {
    const item = document.createElement("li");
    const link = document.createElement("a");
    link.href = source.url;
    link.textContent = source.title || source.url;
    item.append(link);
    sources.append(item);
  }
  if ((resort.sources || []).length === 0) {
    sources.textContent = "Unknown";
  }
  appendRow(list, "Sources", sources);
  article.append(list);
  return article;
};

const renderAtlas = () => {
  const status = document.querySelector("#atlas-status");
  const list = document.querySelector("#resort-list");
  list.replaceChildren();
  const atlas = window.PISTETOURING_ATLAS;
  if (!atlas) {
    status.textContent = "The dataset file did not load.";
    return;
  }
  const resorts = atlas.resorts || [];
  if (resorts.length === 0) {
    status.textContent = "No resorts are in this build yet.";
    return;
  }
  status.textContent = `${resorts.length} resorts. Unknown values are shown, not hidden.`;
  for (const resort of resorts) {
    list.append(renderResort(resort));
  }
};

renderAtlas();
