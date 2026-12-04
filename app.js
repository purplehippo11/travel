"use strict";

const layout = document.body.dataset.layout;
const assets = new URL("assets/", document.currentScript.src);
const storageKey = "the-long-way-shortlist";
const europeanStays = stays.filter((stay) => !stay.outside);
const otherStays = stays.filter((stay) => stay.outside);
const countries = [...new Set(europeanStays.map((stay) => stay.country))].sort();
const saved = readShortlist();

function element(tag, className = "", text = "") {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.textContent = text;
  return node;
}

function readShortlist() {
  try {
    const ids = JSON.parse(localStorage.getItem(storageKey) || "[]");
    return new Set(Array.isArray(ids) ? ids.filter((id) => stays.some((stay) => stay.id === id)) : []);
  } catch {
    return new Set();
  }
}

function listingUrl(stay) {
  return stay.url || `https://www.worldpackers.com/positions/${stay.id}`;
}

function externalLink(name, url, className = "") {
  const anchor = element("a", className, name);
  anchor.href = url;
  anchor.target = "_blank";
  anchor.rel = "noopener";
  return anchor;
}

function makeSaveButton(stay) {
  const button = element("button", "save-button");
  button.type = "button";
  button.dataset.save = stay.id;
  button.setAttribute("aria-label", `Shortlist ${stay.title}`);
  const icon = element("span", "save-icon");
  icon.setAttribute("aria-hidden", "true");
  button.append(icon);
  updateSaveButton(button);
  return button;
}

function updateSaveButton(button) {
  const selected = saved.has(button.dataset.save);
  button.setAttribute("aria-pressed", String(selected));
  button.title = selected ? "Remove from shortlist" : "Add to shortlist";
}

function makeStayHeading(stay) {
  const copy = element("div", "stay-copy");
  const name = element("h3", "stay-name");
  name.append(externalLink(stay.title, listingUrl(stay)));
  const location = [stay.place, stay.country].filter(Boolean).join(", ");
  copy.append(name, element("p", "stay-location", location));
  return copy;
}

function makeStayCard(stay) {
  const item = element("article", "stay-card");
  const heading = makeStayHeading(stay);
  const detail = element("p", "stay-description", stay.description);
  item.append(heading, makeSaveButton(stay), detail);
  if (stay.type) {
    const terms = element("ul", "stay-terms");
    for (const text of [stay.type, `${stay.minimum} minimum`, stay.pairs ? "Pairs welcome" : "Solo only"]) {
      terms.append(element("li", "", text));
    }
    if (stay.fee) terms.append(element("li", "host-fee", `${stay.fee} host fee`));
    item.append(terms);
  }
  return item;
}

function makeStayTable(items) {
  const table = element("table", "stay-table");
  const caption = element("caption", "visually-hidden", "Compare Worldpackers stays");
  const head = element("thead");
  const columns = element("tr");
  for (const [label, className] of [["Stay", ""], ["Minimum", ""], ["Group", "group-col"], ["Host fee", "fee-col"], ["Shortlist", "save-col"]]) {
    const cell = element("th", className, label);
    cell.scope = "col";
    columns.append(cell);
  }
  head.append(columns);

  const body = element("tbody");
  for (const stay of items) {
    const row = element("tr");
    const name = element("td", "name-cell");
    const content = makeStayHeading(stay);
    content.append(element("p", "stay-description", stay.description));
    name.append(content);
    const minimum = element("td", "minimum-cell", stay.minimum);
    minimum.append(element("span", "mobile-terms", stay.pairs ? "Pairs welcome" : "Solo only"));
    if (stay.fee) minimum.append(element("span", "mobile-terms host-fee", `${stay.fee} host fee`));
    const group = element("td", "group-col", stay.pairs ? "Pairs welcome" : "Solo only");
    const fee = element("td", `fee-col${stay.fee ? " host-fee" : ""}`, stay.fee || "—");
    const save = element("td", "save-col");
    save.append(makeSaveButton(stay));
    row.append(name, minimum, group, fee, save);
    body.append(row);
  }
  table.append(caption, head, body);
  return table;
}

const staysSection = document.querySelector("[data-stays]");
staysSection.innerHTML = `
  <div class="stay-controls">
    <label class="search-control">
      <span class="visually-hidden">Search stays</span>
      <input id="stay-search" type="search" placeholder="Search stays" autocomplete="off">
    </label>
    <label class="country-control">
      <span class="visually-hidden">Filter by country</span>
      <select id="stay-country"><option value="">All countries</option></select>
    </label>
    <button type="button" class="control shortlist-toggle" id="shortlist-toggle" aria-pressed="false">
      Shortlist <span id="shortlist-count"></span>
    </button>
  </div>
  <p id="results-count" class="list-count" role="status"></p>
  <div id="stay-results"></div>
  <p id="no-results" class="no-results" hidden></p>
  <details class="outside" id="outside-europe">
    <summary>Outside Europe <span id="outside-count"></span></summary>
    <div id="outside-results" class="stay-list"></div>
  </details>
  <p id="save-notice" class="visually-hidden" role="status"></p>
`;

const search = document.querySelector("#stay-search");
const country = document.querySelector("#stay-country");
const shortlist = document.querySelector("#shortlist-toggle");
const shortlistCount = document.querySelector("#shortlist-count");
const results = document.querySelector("#stay-results");
const resultsCount = document.querySelector("#results-count");
const outside = document.querySelector("#outside-europe");
const outsideResults = document.querySelector("#outside-results");
const outsideCount = document.querySelector("#outside-count");
const empty = document.querySelector("#no-results");
const saveNotice = document.querySelector("#save-notice");
const atlasPreviewCount = 4;
const atlasMore = layout === "atlas" ? element("button", "control atlas-more") : null;
let atlasExpanded = false;

if (atlasMore) {
  atlasMore.type = "button";
  atlasMore.setAttribute("aria-controls", "stay-results");
  results.after(atlasMore);
  atlasMore.addEventListener("click", () => {
    atlasExpanded = !atlasExpanded;
    renderStays();
    if (atlasExpanded) results.querySelectorAll(".stay-name a")[atlasPreviewCount]?.focus();
  });
}

for (const name of countries) country.add(new Option(name, name));
country.add(new Option("Outside Europe", "outside"));

function normalize(text) {
  return text.toLowerCase().normalize("NFD").replace(/\p{Mark}/gu, "").replaceAll("ø", "o");
}

function renderStays() {
  const words = normalize(search.value).trim().split(/\s+/).filter(Boolean);
  const selectedCountry = country.value;
  const onlySaved = shortlist.getAttribute("aria-pressed") === "true";
  const defaultView = !words.length && !selectedCountry && !onlySaved;

  function matches(stay) {
    if (onlySaved && !saved.has(stay.id)) return false;
    if (selectedCountry === "outside" && !stay.outside) return false;
    if (selectedCountry && selectedCountry !== "outside" && selectedCountry !== stay.country) return false;
    const searchable = normalize([stay.title, stay.place, stay.country, stay.type, stay.description].join(" "));
    return words.every((word) => searchable.includes(word));
  }

  const inEurope = europeanStays.filter(matches);
  const elsewhere = otherStays.filter(matches);
  const count = inEurope.length + (defaultView ? 0 : elsewhere.length);
  resultsCount.textContent = defaultView ? `${inEurope.length} stays in Europe` : `${count} ${count === 1 ? "result" : "results"}`;
  shortlistCount.textContent = saved.size;
  results.replaceChildren();

  if (inEurope.length) {
    if (layout === "desk") {
      results.append(makeStayTable(inEurope));
    } else {
      const list = element("div", "stay-list");
      const visible = atlasMore && defaultView && !atlasExpanded ? inEurope.slice(0, atlasPreviewCount) : inEurope;
      list.append(...visible.map(makeStayCard));
      results.append(list);
    }
  }

  if (atlasMore) {
    atlasMore.hidden = !defaultView || inEurope.length <= atlasPreviewCount;
    atlasMore.setAttribute("aria-expanded", String(atlasExpanded));
    atlasMore.textContent = atlasExpanded ? "Show fewer stays" : `Show ${inEurope.length - atlasPreviewCount} more stays`;
  }

  outside.hidden = !elsewhere.length;
  outside.open = Boolean(elsewhere.length && !defaultView);
  outsideResults.replaceChildren(...elsewhere.map(makeStayCard));
  outsideCount.textContent = `(${elsewhere.length})`;
  empty.hidden = count > 0;
  empty.textContent = onlySaved && saved.size === 0
    ? "Save a stay to start your shortlist."
    : "No matches. Try a different country or search.";

  for (const button of document.querySelectorAll("[data-map-country]")) {
    button.setAttribute("aria-pressed", String(button.dataset.mapCountry === selectedCountry));
  }
}

function toggleSave(event) {
  const button = event.target.closest("[data-save]");
  if (!button) return;
  const id = button.dataset.save;
  const wasSaved = saved.delete(id);
  if (!wasSaved) saved.add(id);

  const stay = stays.find((item) => item.id === id);
  let message = `${stay.title} ${wasSaved ? "removed from" : "added to"} your shortlist.`;
  try {
    localStorage.setItem(storageKey, JSON.stringify([...saved]));
  } catch {
    message += " This browser could not save your changes for next time.";
  }
  saveNotice.textContent = message;

  if (wasSaved && shortlist.getAttribute("aria-pressed") === "true") {
    const index = [...document.querySelectorAll("[data-save]")].indexOf(button);
    renderStays();
    const remaining = document.querySelectorAll("[data-save]");
    (remaining[index] || remaining[index - 1] || shortlist).focus();
  } else {
    updateSaveButton(button);
    shortlistCount.textContent = saved.size;
  }
  updateShare();
}

search.addEventListener("input", renderStays);
country.addEventListener("change", renderStays);
shortlist.addEventListener("click", () => {
  shortlist.setAttribute("aria-pressed", String(shortlist.getAttribute("aria-pressed") !== "true"));
  renderStays();
});
staysSection.addEventListener("click", toggleSave);

const map = document.querySelector("[data-map]");
if (map) {
  // Points are approximate country centers on the map’s latitude and longitude grid.
  const markers = [
    ["Norway", "NO", 8.4, 62.15],
    ["Sweden", "SE", 16.5, 62.5],
    ["Denmark", "DK", 10.05, 56.1],
    ["United Kingdom", "UK", -2.2, 54.1],
    ["France", "FR", 2.5, 46.9],
    ["Italy", "IT", 12.6, 43.1],
    ["Portugal", "PT", -8.2, 40.2],
  ];
  for (const [name, code, longitude, latitude] of markers) {
    const count = europeanStays.filter((stay) => stay.country === name).length;
    const marker = element("button", "map-marker");
    marker.type = "button";
    marker.dataset.mapCountry = name;
    marker.setAttribute("aria-label", `${name}, ${count} ${count === 1 ? "stay" : "stays"}`);
    marker.append(element("span", "map-name", name), element("span", "map-code", code), element("span", "map-count", count));
    marker.style.left = `${(longitude + 16) / 49 * 100}%`;
    marker.style.top = `${(71 - latitude) / 38 * 100}%`;
    marker.addEventListener("click", () => {
      country.value = country.value === name ? "" : name;
      renderStays();
    });
    map.append(marker);
  }
}

const ideas = document.querySelector("[data-destinations]");
for (const [index, place] of destinations.entries()) {
  const item = element("article", "destination");
  if (layout === "postcards") {
    const image = element("img", "destination-image");
    image.src = new URL(place.photo, assets);
    image.alt = place.alt;
    if (index === 0) image.fetchPriority = "high";
    item.append(image);
  }
  const copy = element("div", "destination-copy");
  const heading = element("h3");
  const url = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place.map)}`;
  heading.append(externalLink(place.name, url));
  copy.append(heading, element("p", "destination-country", place.country), element("p", "destination-note", place.description));
  item.append(copy);
  ideas.append(item);
}

const decisionArea = document.querySelector("[data-decisions]");
const decisionList = element("ul");
for (const decision of decisions) decisionList.append(element("li", "", decision));
decisionArea.append(element("h3", "", "To decide"), decisionList);

const shareSlot = document.querySelector("[data-share]");
shareSlot.innerHTML = `
  <details class="share-panel" id="share-panel">
    <summary class="control">Share</summary>
    <div class="share-content">
      <div class="share-block" id="share-link-block" hidden>
        <label for="share-url">Itinerary link</label>
        <input id="share-url" type="url" readonly>
        <button type="button" class="control" id="copy-link">Copy link</button>
      </div>
      <p id="share-local" hidden>The itinerary link will be available after publishing.</p>
      <div class="share-block" id="share-list-block" hidden>
        <label for="share-list">Your shortlist</label>
        <textarea id="share-list" rows="3" readonly></textarea>
        <button type="button" class="control" id="copy-shortlist">Copy shortlist</button>
      </div>
      <p id="copy-notice" role="status"></p>
    </div>
  </details>
`;

const share = document.querySelector("#share-panel");
const shareUrl = document.querySelector("#share-url");
const shareList = document.querySelector("#share-list");
const copyNotice = document.querySelector("#copy-notice");

function updateShare() {
  const url = new URL(location.href);
  const local = url.protocol === "file:" || ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  url.hash = "";
  url.search = "";
  document.querySelector("#share-link-block").hidden = local;
  document.querySelector("#share-local").hidden = !local;
  shareUrl.value = url.href;
  const lines = stays.filter((stay) => saved.has(stay.id)).map((stay) => `${stay.title} — ${listingUrl(stay)}`);
  document.querySelector("#share-list-block").hidden = lines.length === 0;
  shareList.value = ["Europe 2027 shortlist", ...lines].join("\n");
  copyNotice.textContent = "";
}

async function copy(field, message) {
  try {
    await navigator.clipboard.writeText(field.value);
    copyNotice.textContent = message;
  } catch {
    field.focus();
    field.select();
    copyNotice.textContent = "Text selected. Use your device’s Copy command.";
  }
}

document.querySelector("#copy-link").addEventListener("click", () => copy(shareUrl, "Link copied."));
document.querySelector("#copy-shortlist").addEventListener("click", () => copy(shareList, "Shortlist copied."));
document.addEventListener("click", (event) => {
  if (share.open && !share.contains(event.target)) share.open = false;
});
share.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && share.open) {
    event.stopPropagation();
    share.open = false;
    share.querySelector("summary").focus();
  }
});

renderStays();
updateShare();
