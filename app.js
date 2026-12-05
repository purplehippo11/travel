"use strict";

const layout = document.body.dataset.layout;
const storageKey = "the-long-way-shortlist";
const europeanStays = stays.filter((stay) => !stay.outside);
const otherStays = stays.filter((stay) => stay.outside);
const countries = [...new Set(europeanStays.map((stay) => stay.country))].sort();
const saved = readShortlist();
const expandedStays = new Set();
const ideas = document.querySelector("[data-destinations]");
const postcardLinks = new Map([...ideas.querySelectorAll(".destination-link")]
  .map((link) => [link.hash.slice("#stay-".length), link]));

function element(tag, className = "", text = "") {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.textContent = text;
  return node;
}

function signalPostcards(target, name, detail) {
  if (layout === "postcards") {
    target.dispatchEvent(new CustomEvent(`postcards:${name}`, { bubbles: true, detail }));
  }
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
  if (layout === "postcards") button.append(element("span", "save-label"));
  updateSaveButton(button);
  return button;
}

function updateSaveButton(button) {
  const selected = saved.has(button.dataset.save);
  button.setAttribute("aria-pressed", String(selected));
  button.title = selected ? "Remove from shortlist" : "Add to shortlist";
  const label = button.querySelector(".save-label");
  if (label) {
    const stay = stays.find((item) => item.id === button.dataset.save);
    label.textContent = selected ? "Saved" : "Save";
    button.setAttribute("aria-label", `${label.textContent} ${stay.title}`);
  }
}

function makeStayHeading(stay) {
  const copy = element("div", "stay-copy");
  const name = element("h3", "stay-name");
  if (layout === "postcards") name.textContent = stay.title;
  else name.append(externalLink(stay.title, listingUrl(stay)));
  const location = [stay.place, stay.country].filter(Boolean).join(", ");
  copy.append(name, element("p", "stay-location", location));
  const postcard = postcardLinks.get(stay.id)?.querySelector("img");
  if (postcard) {
    const thumb = element("img", "stay-postcard-thumb");
    thumb.alt = "";
    thumb.loading = "lazy";
    thumb.sizes = postcard.sizes;
    thumb.srcset = postcard.srcset;
    thumb.src = postcard.src;
    copy.prepend(thumb);
  }
  return copy;
}

function stayTerms(stay) {
  return [stay.type, stay.minimum && `${stay.minimum} minimum`, stay.pairs ? "Pairs welcome" : "Solo only"].filter(Boolean);
}

function makeStayCard(stay) {
  const item = element("article", "stay-card");
  const heading = makeStayHeading(stay);
  const detail = element("p", "stay-description", stay.description);
  item.append(heading, makeSaveButton(stay), detail);
  if (stay.type) {
    const terms = element("ul", "stay-terms");
    for (const text of stayTerms(stay)) {
      terms.append(element("li", "", text));
    }
    if (stay.fee) terms.append(element("li", "host-fee", `${stay.fee} host fee`));
    item.append(terms);
  }
  if (layout === "postcards") {
    item.id = `stay-${stay.id}`;
    item.toggleAttribute("data-postcard-target", location.hash === `#${item.id}`);
    const note = stayDetails[stay.id]?.planningNote;
    if (note) item.append(element("p", "stay-planning-note", note));
    item.append(makeStayDetails(stay));
  }
  return item;
}

function makeStayDetails(stay) {
  const data = stayDetails[stay.id];
  const descriptionUrl = data?.descriptionUrl || listingUrl(stay);
  const details = element("details", "stay-details");
  details.dataset.stayDetails = stay.id;
  details.open = expandedStays.has(stay.id);
  const summary = element("summary", "stay-details-summary");
  const label = element("span", "", "Details & reviews");
  label.append(element("span", "visually-hidden", ` for ${stay.title}`));
  summary.append(label);
  const reviewType = data?.externalReviews ? "external reviews" : data?.reviewCount === 1 ? "review" : "reviews";
  if (data?.rating != null && data.reviewCount > 0) {
    summary.append(element("span", "stay-rating", `${data.rating.toFixed(1)}/5 · ${data.reviewCount} ${reviewType}`));
  }
  const arrivalLine = element("span", "stay-arrival-line");
  arrivalLine.setAttribute("aria-hidden", "true");
  summary.append(arrivalLine);
  details.append(summary);

  const body = element("div", "stay-details-body");
  const story = element("div", "stay-story");
  body.append(story);
  if (!data) {
    story.append(element("p", "", "Details are available on Worldpackers."));
  } else {
    story.append(element("h4", "", "From the host"));
    if (data.excerpt) {
      const quote = element("blockquote", "stay-excerpt");
      quote.cite = descriptionUrl;
      quote.append(element("p", "", `“${data.excerpt}”`));
      story.append(quote);
    }
    if (data.overview) story.append(element("p", "", data.overview));
  }

  const links = element("p", "stay-source-links");
  const descriptionLabel = data?.reviewsOnListing ? "Full description and reviews on Worldpackers" : data?.excerpt ? "Full description on Worldpackers" : "Open original listing";
  links.append(externalLink(descriptionLabel, descriptionUrl));
  if (descriptionUrl !== listingUrl(stay)) links.append(externalLink("Original listing", listingUrl(stay)));
  story.append(links);

  if (data) {
    const reviewSection = element("div", "stay-review-section");
    reviewSection.append(element("h4", "", data.externalReviews ? "Review source" : "Review highlights"));
    if (data.reviewHighlights?.length) {
      const reviews = element("ul", "stay-reviews");
      for (const highlight of data.reviewHighlights) reviews.append(element("li", "", highlight));
      reviewSection.append(reviews);
    }
    const reviewActions = element("div", "stay-review-actions");
    if (data.reviewCount > 0 && !data.externalReviews && !data.reviewsOnListing) {
      reviewActions.append(externalLink("All reviews on Worldpackers", `https://www.worldpackers.com/positions/${stay.id}/reviews`));
    }
    reviewActions.append(makeSaveButton(stay));
    reviewSection.append(reviewActions);
    story.append(reviewSection);

    const length = stay.minimum && (data.maximum ? `${stay.minimum} minimum, up to ${data.maximum}` : `${stay.minimum} minimum`);
    const daysOff = data.daysOff != null ? `${data.daysOff} per week` : "";
    const facts = [
      ["Work", data.work], ["Stay length", length], ["Days off", daysOff],
      ["Lodging", data.lodging], ["Meals", data.meals], ["Host fee", stay.fee],
      ["Requirements", data.requirements], ["Other details", data.extras],
    ];
    const factsList = element("dl", "stay-facts");
    for (const [name, value] of facts) {
      if (!value?.length) continue;
      const fact = element("div", ["Work", "Requirements", "Other details"].includes(name) ? "stay-fact-wide" : "");
      const definition = element("dd");
      if (Array.isArray(value)) {
        const items = element("ul", "stay-requirements");
        for (const requirement of value) items.append(element("li", "", requirement));
        definition.append(items);
      } else {
        definition.textContent = value;
      }
      fact.append(element("dt", "", name), definition);
      factsList.append(fact);
    }
    if (factsList.childElementCount) {
      const factsPanel = element("div", "stay-practical");
      factsPanel.append(element("h4", "", "Practical details"), factsList);
      body.append(factsPanel);
    }
  }
  details.append(body);
  return details;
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
      Shortlist <span id="shortlist-count"><span></span></span>
    </button>
  </div>
  <div class="results-bar">
    <p id="results-count" class="list-count" role="status"></p>
    <div class="results-actions" id="results-actions" hidden>
      <button type="button" class="text-control" id="reset-filters" hidden>Clear filters</button>
      <button type="button" class="text-control" id="copy-shortlist-here" hidden>Copy shortlist</button>
      <span id="shortlist-copy-notice" role="status"></span>
    </div>
  </div>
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
const shortlistCount = document.querySelector("#shortlist-count > span");
const results = document.querySelector("#stay-results");
const resultsCount = document.querySelector("#results-count");
const outside = document.querySelector("#outside-europe");
const outsideResults = document.querySelector("#outside-results");
const outsideCount = document.querySelector("#outside-count");
const empty = document.querySelector("#no-results");
const saveNotice = document.querySelector("#save-notice");
const resultsActions = document.querySelector("#results-actions");
const resetFilters = document.querySelector("#reset-filters");
const copyShortlistHere = document.querySelector("#copy-shortlist-here");
const shortlistCopyNotice = document.querySelector("#shortlist-copy-notice");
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

function renderStays(animateChange = false) {
  if (animateChange) signalPostcards(staysSection, "before-results");
  for (const details of staysSection.querySelectorAll("[data-stay-details]")) {
    if (details.open) expandedStays.add(details.dataset.stayDetails);
    else expandedStays.delete(details.dataset.stayDetails);
  }
  const words = normalize(search.value).trim().split(/\s+/).filter(Boolean);
  const selectedCountry = country.value;
  const onlySaved = shortlist.getAttribute("aria-pressed") === "true";
  const defaultView = !words.length && !selectedCountry && !onlySaved;
  const shortlistView = layout === "postcards" && onlySaved;

  function matches(stay) {
    if (shortlistView) return saved.has(stay.id);
    if (onlySaved && !saved.has(stay.id)) return false;
    if (selectedCountry === "outside" && !stay.outside) return false;
    if (selectedCountry && selectedCountry !== "outside" && selectedCountry !== stay.country) return false;
    const extra = layout === "postcards" ? stayDetails[stay.id] : null;
    const terms = extra ? [...stayTerms(stay), stay.fee, extra.maximum, extra.planningNote, ...(extra.requirements ?? [])] : [];
    const searchable = normalize([stay.title, stay.place, stay.country, stay.type, stay.description, extra?.overview, extra?.work, extra?.lodging, extra?.meals, ...terms].join(" "));
    return words.every((word) => searchable.includes(word));
  }

  const inEurope = europeanStays.filter(matches);
  const elsewhere = otherStays.filter(matches);
  const count = inEurope.length + (defaultView ? 0 : elsewhere.length);
  const resultText = defaultView ? `${inEurope.length} stays in Europe` : `${count} ${count === 1 ? "result" : "results"}`;
  resultsCount.textContent = shortlistView
    ? `${count} saved ${count === 1 ? "stay" : "stays"} · Saved in this browser`
    : resultText;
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
  outside.open = Boolean(elsewhere.length && (!defaultView || (layout === "postcards" && outside.open)));
  outsideResults.replaceChildren(...elsewhere.map(makeStayCard));
  outsideCount.textContent = `(${elsewhere.length})`;
  empty.hidden = count > 0;
  empty.textContent = onlySaved && saved.size === 0
    ? "Save a stay to start your shortlist."
    : "No matches. Try a different country or search.";
  if (layout === "postcards") {
    search.disabled = shortlistView;
    country.disabled = shortlistView;
    resetFilters.hidden = defaultView || (shortlistView && count > 0);
    resetFilters.textContent = shortlistView ? "Browse stays" : "Clear filters";
    copyShortlistHere.hidden = !shortlistView || count === 0;
    resultsActions.hidden = resetFilters.hidden && copyShortlistHere.hidden;
    shortlistCopyNotice.textContent = "";
  }

  for (const button of document.querySelectorAll("[data-map-country]")) {
    button.setAttribute("aria-pressed", String(button.dataset.mapCountry === selectedCountry));
  }
  if (animateChange) signalPostcards(staysSection, "results");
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
    const selector = layout === "postcards" ? ".stay-card > [data-save]" : "[data-save]";
    const primaryButton = button.closest(".stay-card")?.querySelector(":scope > [data-save]") || button;
    const index = [...document.querySelectorAll(selector)].indexOf(primaryButton);
    renderStays(true);
    const remaining = document.querySelectorAll(selector);
    (remaining[index] || remaining[index - 1] || shortlist).focus();
  } else {
    for (const related of staysSection.querySelectorAll(`[data-save="${id}"]`)) updateSaveButton(related);
    shortlistCount.textContent = saved.size;
    signalPostcards(button, "bookmark");
  }
  signalPostcards(shortlistCount, "shortlist-count", { added: !wasSaved });
  updateShare();
}

search.addEventListener("input", () => renderStays());
country.addEventListener("change", () => renderStays(true));
shortlist.addEventListener("click", () => {
  shortlist.setAttribute("aria-pressed", String(shortlist.getAttribute("aria-pressed") !== "true"));
  renderStays(true);
});
staysSection.addEventListener("click", toggleSave);
resetFilters.addEventListener("click", () => {
  if (shortlist.getAttribute("aria-pressed") === "true") {
    shortlist.setAttribute("aria-pressed", "false");
  } else {
    search.value = "";
    country.value = "";
  }
  renderStays(true);
  search.focus();
});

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

if (layout === "postcards") {
  for (const [id, link] of postcardLinks) {
    const stay = europeanStays.find((item) => item.id === id);
    if (!stay) continue;
    const caption = link.querySelector(".destination-note");
    if (caption.textContent !== stay.title) caption.textContent = stay.title;
    link.addEventListener("click", (event) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      signalPostcards(link, "departure");
      if (location.hash !== link.hash) {
        history.replaceState({
          ...history.state,
          postcardsBrowse: {
            search: search.value,
            country: country.value,
            shortlist: shortlist.getAttribute("aria-pressed"),
            outsideOpen: outside.open,
            postcard: stay.id,
          },
        }, "");
        history.pushState(null, "", link.hash);
      }
      revealLinkedStay(true);
    });
  }
  window.addEventListener("hashchange", () => {
    const previous = history.state?.postcardsBrowse;
    if (previous) {
      search.value = previous.search;
      country.value = previous.country;
      shortlist.setAttribute("aria-pressed", previous.shortlist);
      outside.open = previous.outsideOpen;
      renderStays();
    }
    revealLinkedStay();
    if (previous && !/^#stay-\d+$/.test(location.hash)) {
      postcardLinks.get(previous.postcard)?.focus({ preventScroll: true });
    }
  });
} else {
  for (const place of destinations) {
    const item = element("article", "destination");
    const copy = element("div", "destination-copy");
    const heading = element("h3");
    const url = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place.map)}`;
    heading.append(externalLink(place.name, url));
    copy.append(heading, element("p", "destination-country", place.country), element("p", "destination-note", place.description));
    item.append(copy);
    ideas.append(item);
  }
}

function revealLinkedStay(moveFocus = false) {
  const id = /^#stay-(\d+)$/.exec(location.hash)?.[1];
  const current = staysSection.querySelector("[data-postcard-target]");
  if (current && current.id !== `stay-${id}`) current.removeAttribute("data-postcard-target");
  if (!id || !stays.some((stay) => stay.id === id)) return;
  let card = document.getElementById(`stay-${id}`);
  const filtersCleared = !card;
  if (!card) {
    search.value = "";
    country.value = "";
    shortlist.setAttribute("aria-pressed", "false");
    renderStays();
    card = document.getElementById(`stay-${id}`);
  }
  if (outside.contains(card)) outside.open = true;
  const details = card.querySelector(".stay-details");
  const summary = details.querySelector("summary");
  if (filtersCleared) {
    const note = element("p", "stay-browse-note", "Filters cleared to show this stay. Use Back to return to your filters.");
    note.id = `browse-note-${id}`;
    summary.setAttribute("aria-describedby", note.id);
    details.before(note);
  }
  card.setAttribute("data-postcard-target", "");
  details.open = true;
  card.scrollIntoView({ block: "start" });
  if (moveFocus) {
    summary.focus({ preventScroll: true });
    signalPostcards(summary, "arrival");
  }
}

const decisionArea = document.querySelector("[data-decisions]");
if (!decisionArea.childElementCount) {
  const decisionList = element("ul");
  for (const decision of decisions) decisionList.append(element("li", "", decision));
  decisionArea.append(element("h3", "", "To decide"), decisionList);
}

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
        ${layout === "postcards" ? '<p class="share-hint">Saved in this browser. Copy the shortlist to send it to your friends.</p>' : ""}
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

async function copy(field, message, notice = copyNotice) {
  try {
    await navigator.clipboard.writeText(field.value);
    notice.textContent = message;
    if (layout === "postcards") {
      const check = element("span", "copy-check");
      check.setAttribute("aria-hidden", "true");
      notice.prepend(check);
      signalPostcards(check, "copied");
    }
  } catch {
    share.open = true;
    field.focus();
    field.select();
    copyNotice.textContent = "Text selected. Use your device’s Copy command.";
  }
}

document.querySelector("#copy-link").addEventListener("click", () => copy(shareUrl, "Link copied."));
document.querySelector("#copy-shortlist").addEventListener("click", () => copy(shareList, "Shortlist copied."));
copyShortlistHere.addEventListener("click", () => copy(shareList, "Shortlist copied.", shortlistCopyNotice));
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
if (layout === "postcards") revealLinkedStay();
updateShare();
