"use strict";

const layout = document.body.dataset.layout;
const storageKey = "the-long-way-shortlist";
const europeanStays = stays.filter((stay) => !stay.outside);
const otherStays = stays.filter((stay) => stay.outside);
const countries = [...new Set(europeanStays.map((stay) => stay.country))].sort();
const importedShortlist = readSharedShortlist();
let saved = importedShortlist.size ? new Set(importedShortlist) : readShortlist();
let viewingShared = importedShortlist.size > 0;
const expandedStays = new Set();
const expandedInsights = new Set();
const ideas = document.querySelector("[data-destinations]");
const postcardLinks = new Map(ideas
  ? [...ideas.querySelectorAll(".destination-link")].map((link) => [link.hash.slice("#stay-".length), link])
  : []);

const skipLink = document.querySelector(".skip-link");
if (skipLink) skipLink.textContent = "Skip to stay comparison";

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

function readSharedShortlist() {
  try {
    const parameter = new URL(location.href).searchParams.get("shortlist");
    if (!parameter) return new Set();
    const valid = new Set(stays.map((stay) => stay.id));
    const ids = parameter.split(",").map((id) => id.trim()).filter((id) => valid.has(id));
    return new Set(ids.slice(0, stays.length));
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
  if (name.trim() && !anchor.hasAttribute("aria-label")) {
    anchor.setAttribute("aria-label", `${name} (opens in a new tab)`);
  }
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

// stay-photos.js is a classic script loaded before this one. It may be absent;
// every access is guarded so the desk still renders without a manifest.
const deskThumbSizes = "(max-width: 640px) 5.5rem, (max-width: 1100px) 6rem, 8rem";

function stayPhotoRecord(id) {
  let manifest;
  try {
    manifest = typeof stayPhotos === "undefined" ? null : stayPhotos;
  } catch {
    return null;
  }
  const record = manifest?.[id];
  return record && typeof record === "object" && typeof record.src === "string" && record.src ? record : null;
}

function stayProfile(stay) {
  let profiles;
  try {
    profiles = typeof stayFilterProfiles === "undefined" ? null : stayFilterProfiles;
  } catch {
    return null;
  }
  const profile = profiles?.[stay.id];
  return profile && typeof profile === "object" ? profile : null;
}

function photoSlideFor(stay) {
  const record = stayPhotoRecord(stay.id);
  if (!record) return null;
  const profile = stayProfile(stay);
  return {
    id: stay.id,
    stay,
    record,
    sourceUrl: profile?.sourceUrl || listingUrl(stay),
  };
}

// The carousel is a record of the whole checked list, not the current filter
// view. Source order is the order of stays.js; all 29 normally have a photo.
const photoSlides = stays.map(photoSlideFor).filter(Boolean);

function photoSlideIndex(stayId) {
  return photoSlides.findIndex((slide) => slide.id === stayId);
}

function hideStayPhoto(frame) {
  frame.hidden = true;
  frame.style.display = "none";
}

function makeStayPhoto(stay) {
  const frame = element("figure", "stay-photo-frame");
  const record = stayPhotoRecord(stay.id);
  if (!record) {
    hideStayPhoto(frame);
    return frame;
  }
  const photo = element("img", "stay-photo");
  photo.alt = typeof record.alt === "string" ? record.alt : "";
  photo.loading = "lazy";
  photo.decoding = "async";
  const width = Math.round(Number(record.width));
  const height = Math.round(Number(record.height));
  photo.width = Number.isFinite(width) && width > 0 ? width : 160;
  photo.height = Number.isFinite(height) && height > 0 ? height : 120;
  const srcSet = record.srcSet || record.srcset;
  if (typeof srcSet === "string" && srcSet.trim()) {
    photo.srcset = srcSet.trim();
    const sizes = typeof record.sizes === "string" && record.sizes.trim();
    photo.sizes = sizes || deskThumbSizes;
  }
  photo.src = record.src;
  photo.addEventListener("error", () => hideStayPhoto(frame), { once: true });
  const link = externalLink("", listingUrl(stay), "stay-photo-link");
  link.dataset.stayPhoto = stay.id;
  link.setAttribute("aria-haspopup", "dialog");
  link.setAttribute("aria-controls", "stay-photo-dialog");
  link.append(photo);
  frame.append(link);
  return frame;
}

function makeStayHeading(stay) {
  const copy = element("div", "stay-copy");
  const name = element("h3", "stay-name");
  if (layout === "postcards") name.textContent = stay.title;
  else name.append(externalLink(stay.title, listingUrl(stay)));
  const location = [stay.place, stay.country].filter(Boolean).join(", ");
  if (layout === "desk") {
    const heading = element("div", "stay-heading-copy");
    heading.append(name, element("p", "stay-location", location));
    copy.append(makeStayPhoto(stay), heading);
    return copy;
  }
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
  if (layout === "desk") {
    const amenities = stayAmenities(stay);
    if (amenities) item.append(element("p", "stay-card-amenities", amenities));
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

function reviewSummary(stay) {
  const profile = stayProfile(stay);
  if (!profile) return null;
  const rating = Number(profile.rating);
  const count = Number(profile.reviewCount);
  if (!Number.isFinite(rating) || !Number.isFinite(count) || count <= 0) return null;
  const source = typeof profile.reviewSource === "string" ? profile.reviewSource : "";
  return { rating, count, source, external: /aggregat|external/i.test(source) };
}

function makeReviewCell(stay) {
  const cell = element("td", "review-col");
  const summary = reviewSummary(stay);
  if (!summary) {
    cell.append(element("span", "review-none", "No reviews listed"));
    return cell;
  }
  const link = externalLink("", `https://www.worldpackers.com/positions/${stay.id}/reviews`, "review-link");
  link.setAttribute("aria-label", `${summary.rating.toFixed(1)} out of 5 from ${summary.count} ${summary.count === 1 ? "review" : "reviews"} (opens in a new tab)`);
  link.append(
    element("span", "stay-rating", `${summary.rating.toFixed(1)}/5`),
    element("span", "review-count", `${summary.count} ${summary.count === 1 ? "review" : "reviews"}`),
  );
  cell.append(link);
  if (summary.external) cell.append(element("span", "review-source", "External reviews, not Worldpackers"));
  return cell;
}

function filtersAsOf() {
  try {
    return typeof stayFilterProfilesMeta === "undefined" ? "" : stayFilterProfilesMeta?.asOf || "";
  } catch {
    return "";
  }
}

function hoursText(profile) {
  const parts = [];
  if (profile.hoursPerWeek != null) parts.push(`${profile.hoursPerWeek} hours/week`);
  if (profile.hoursPerDay != null) parts.push(`${profile.hoursPerDay} hours/day`);
  return parts.length ? parts.join(", ") : "Not recorded";
}

function mealsText(profile) {
  if (profile.mealsPerDay == null) return "Not recorded";
  const base = `${profile.mealsPerDay} ${profile.mealsPerDay === 1 ? "meal" : "meals"} per day`;
  if (profile.mealsEveryDay === true) return `${base}, listed every day of the stay`;
  if (profile.mealsEveryDay === false) return `${base}; the listing records an exception (see cautions)`;
  return base;
}

function daysOffText(profile) {
  if (profile.daysOffPerWeek == null) return "Not recorded";
  return `${profile.daysOffPerWeek} ${profile.daysOffPerWeek === 1 ? "day" : "days"} off per week`;
}

function internetText(profile) {
  if (profile.wifi === true) {
    if (profile.wifiQuality === "fast") return "Wi-Fi confirmed: fast connection";
    if (profile.wifiQuality === "basic") return "Wi-Fi confirmed: basic connection";
    return "Wi-Fi confirmed; speed not stated";
  }
  if (profile.wifi === false) return "Wi-Fi not available";
  return "Wi-Fi not confirmed on the listing";
}

function bikesText(profile) {
  if (profile.bikes === true) return "Bikes available";
  if (profile.bikes === false) return "No bikes";
  return "Bikes not confirmed";
}

function lodgingText(profile) {
  const room = profile.privateRoom === true
    ? "Private room listed"
    : profile.privateRoom === false
      ? "Shared room or dorm listed"
      : "Room type not confirmed";
  return [profile.lodging, room].filter(Boolean).join(". ");
}

function reviewsInsightText(stay) {
  const summary = reviewSummary(stay);
  if (!summary) return "No reviews listed";
  const source = summary.source ? ` (${summary.source})` : "";
  return `${summary.rating.toFixed(1)}/5 from ${summary.count} ${summary.count === 1 ? "review" : "reviews"}${source}`;
}

function insightList(title, className, items) {
  const section = element("div", className);
  section.append(element("h4", "", title));
  const list = element("ul", "");
  for (const item of items) list.append(element("li", "", item));
  section.append(list);
  return section;
}

const evidenceLabels = { meals: "Meals", daysOff: "Days off", wifi: "Wi-Fi", bikes: "Bikes" };

function makeStayInsight(stay) {
  const profile = stayProfile(stay);
  const details = element("details", "stay-insight");
  details.dataset.stayInsight = stay.id;
  details.open = expandedInsights.has(stay.id);
  const summary = element("summary", "stay-insight-summary");
  summary.append(element("span", "stay-insight-title", "Room, meals & notes"));
  const cautions = cautionCount(profile);
  summary.append(element("span", cautions ? "stay-caution-count" : "stay-caution-count is-empty", `${cautions} ${cautions === 1 ? "caution" : "cautions"}`));
  details.append(summary);
  const body = element("div", "stay-insight-body");

  if (!profile) {
    body.append(element("p", "stay-insight-empty", "Room, meal and Wi-Fi details are not recorded for this stay. Check the listing for current terms."));
  } else {
    const facts = element("dl", "stay-insight-facts");
    const addFact = (label, value) => {
      if (!value) return;
      const row = element("div", "stay-insight-fact");
      row.append(element("dt", "", label), element("dd", "", value));
      facts.append(row);
    };
    addFact("Work schedule", hoursText(profile));
    addFact("Meals", mealsText(profile));
    addFact("Days off", daysOffText(profile));
    addFact("Internet", internetText(profile));
    addFact("Bikes", bikesText(profile));
    addFact("Accommodation", lodgingText(profile));
    addFact("Reviews", reviewsInsightText(stay));
    if (stay.minimum) addFact("Listed minimum", stay.minimum);
    const listedFee = profile.hostFee?.raw || stay.fee;
    if (listedFee) addFact("Listed fee", listedFee);
    if (facts.childElementCount) body.append(facts);

    if (profile.notes?.length) body.append(insightList("Notes & clarifications", "stay-insight-notes", profile.notes));
    if (profile.cautions?.length) body.append(insightList("Cautions", "stay-insight-cautions stay-cautions", profile.cautions));
    if (profile.flags?.length) body.append(insightList("Flags", "stay-insight-flags", profile.flags));

    if (profile.evidence && typeof profile.evidence === "object") {
      const section = element("div", "stay-insight-evidence");
      section.append(element("h4", "", "Evidence from the listing"));
      const list = element("dl", "stay-insight-evidence-list");
      for (const [key, value] of Object.entries(profile.evidence)) {
        if (!value) continue;
        const row = element("div", "");
        row.append(element("dt", "", evidenceLabels[key] || key), element("dd", "", value));
        list.append(row);
      }
      if (list.childElementCount) {
        section.append(list);
        body.append(section);
      }
    }
  }

  const source = element("p", "stay-insight-source");
  const asOf = filtersAsOf();
  if (asOf) source.append(element("span", "", `Listing checked ${asOf}. `));
  source.append(externalLink("Source & current terms", profile?.sourceUrl || listingUrl(stay)));
  body.append(source);
  details.append(body);
  return details;
}

function stayAmenities(stay) {
  const profile = stayProfile(stay);
  if (!profile) return "";
  const parts = [];
  if (profile.mealsPerDay != null) {
    parts.push(`${profile.mealsPerDay} meals/day${profile.mealsEveryDay === false ? " (exceptions)" : ""}`);
  }
  if (profile.daysOffPerWeek != null) parts.push(`${profile.daysOffPerWeek} days off`);
  if (profile.wifi === true) parts.push(profile.wifiQuality === "fast" ? "Fast Wi-Fi" : "Wi-Fi");
  else if (profile.wifi === false) parts.push("No Wi-Fi");
  else parts.push("Wi-Fi not confirmed");
  if (profile.bikes === true) parts.push("Bikes");
  return parts.join(" · ");
}

function minimumDaysLabel(stay, profile) {
  const minDays = profile ? Number(profile.minDays) : NaN;
  if (Number.isFinite(minDays) && minDays > 0) {
    return `${minDays} ${minDays === 1 ? "day" : "days"}`;
  }
  return stay.minimum || "—";
}

function weeklyFeeLabel(stay, profile) {
  const fee = profile?.hostFee;
  const amount = Number(fee?.amount);
  if (Number.isFinite(amount) && amount > 0) {
    const weekly = fee.per === "week" ? amount : fee.per === "day" ? amount * 7 : null;
    if (weekly != null) return `€${weekly}/week`;
  }
  return stay.fee || "";
}

function stripAmenityMentions(text, profile) {
  let value = text;
  if (profile.wifi !== true) value = value.replace(/wi[-\s]?fi/gi, "");
  if (profile.bikes !== true) value = value.replace(/\bbikes?\b/gi, "");
  return value;
}

function profileSearchParts(profile) {
  if (!profile) return [];
  const parts = [];
  if (profile.lodging) parts.push(profile.lodging);
  if (profile.hoursPerWeek != null) parts.push(`${profile.hoursPerWeek} hours per week`);
  if (profile.hoursPerDay != null) parts.push(`${profile.hoursPerDay} hours per day`);
  if (profile.mealsPerDay != null) {
    parts.push(`${profile.mealsPerDay} ${profile.mealsPerDay === 1 ? "meal" : "meals"} per day`);
  }
  if (profile.mealsEveryDay === true) parts.push("meals every day");
  if (profile.daysOffPerWeek != null) parts.push(`${profile.daysOffPerWeek} days off per week`);
  const rating = Number(profile.rating);
  if (Number.isFinite(rating)) parts.push(`${rating} out of 5 rating`);
  const reviewCount = Number(profile.reviewCount);
  if (Number.isFinite(reviewCount) && reviewCount > 0) parts.push(`${reviewCount} reviews`);
  if (profile.wifi === true) {
    parts.push(profile.wifiQuality === "fast" ? "Wi-Fi fast wifi" : "Wi-Fi wifi");
  }
  if (profile.bikes === true) parts.push("Bikes available");
  if (profile.privateRoom === true) parts.push("Private room");
  for (const note of profile.notes || []) parts.push(stripAmenityMentions(note, profile));
  for (const caution of profile.cautions || []) parts.push(stripAmenityMentions(caution, profile));
  return parts;
}

function cautionCount(profile) {
  return Array.isArray(profile?.cautions) ? profile.cautions.length : 0;
}

function makeStayTable(items) {
  const table = element("table", "stay-table");
  const caption = element("caption", "visually-hidden", "Compare Worldpackers stays");
  const head = element("thead");
  const columns = element("tr");
  for (const [label, className] of [["Stay", ""], ["Minimum", ""], ["Group", "group-col"], ["Reviews", "review-col"], ["Host fee", "fee-col"], ["Shortlist", "save-col"]]) {
    const cell = element("th", className, label);
    cell.scope = "col";
    columns.append(cell);
  }
  head.append(columns);

  const body = element("tbody");
  for (const stay of items) {
    const row = element("tr");
    row.dataset.stayId = stay.id;
    const profile = stayProfile(stay);
    const minLabel = minimumDaysLabel(stay, profile);
    const feeLabel = weeklyFeeLabel(stay, profile);
    const name = element("td", "name-cell");
    name.append(makeStayHeading(stay), element("p", "stay-description", stay.description), makeStayInsight(stay));
    const minimum = element("td", "minimum-cell", minLabel);
    minimum.append(element("span", "mobile-terms", stay.pairs ? "Pairs welcome" : "Solo only"));
    if (feeLabel) minimum.append(element("span", "mobile-terms host-fee", `${feeLabel} host fee`));
    const summary = reviewSummary(stay);
    const reviewTerms = element("span", "mobile-terms review-terms");
    if (summary) {
      reviewTerms.append(
        element("span", "stay-rating", `${summary.rating.toFixed(1)}/5`),
        ` · ${summary.count} ${summary.count === 1 ? "review" : "reviews"}${summary.external ? " · External" : ""}`,
      );
    } else {
      reviewTerms.textContent = "No reviews listed";
    }
    minimum.append(reviewTerms);
    const group = element("td", "group-col", stay.pairs ? "Pairs welcome" : "Solo only");
    const review = makeReviewCell(stay);
    const fee = element("td", `fee-col${feeLabel ? " host-fee" : ""}`, feeLabel || "—");
    const save = element("td", "save-col");
    save.append(makeSaveButton(stay));
    row.append(name, minimum, group, review, fee, save);
    body.append(row);
  }
  table.append(caption, head, body);
  return table;
}

const staysSection = document.querySelector("[data-stays]");
const deskFilterBar = layout === "desk" ? `
  <div class="filter-toolbar">
    <button type="button" class="control filter-preset" id="essentials-toggle" aria-pressed="false" aria-controls="stay-results">Trip essentials</button>
    <details class="advanced-filters" id="advanced-filters">
      <summary class="control advanced-summary" aria-controls="stay-results">More filters <span id="advanced-filter-count" class="filter-count"></span><span id="advanced-result-summary" class="filter-summary" hidden></span><span id="advanced-chips" class="filter-chips" hidden></span></summary>
      <div class="advanced-body">
        <label class="filter-check"><input type="checkbox" id="filter-pairs" name="pairs" aria-describedby="pairs-hint"> <span>Pairs &amp; groups (2 people)</span></label>
        <label class="filter-check"><input type="checkbox" id="filter-meals" name="meals"> <span>3 meals every day</span></label>
        <label class="filter-check"><input type="checkbox" id="filter-days-off" name="daysOff"> <span>2+ days off</span></label>
        <label class="filter-check"><input type="checkbox" id="filter-private-room" name="privateRoom"> <span>Private room available</span></label>
        <label class="filter-check"><input type="checkbox" id="filter-bikes" name="bikes"> <span>Bikes available</span></label>
        <label class="filter-check"><input type="checkbox" id="filter-has-cautions" name="hasCautions"> <span>Has cautions</span></label>
        <label class="filter-check"><input type="checkbox" id="filter-include-unknown" name="includeUnknown"> <span>Include unconfirmed details</span></label>
        <p class="filter-helper" id="pairs-hint">Pairs &amp; groups (2 people); larger groups must be confirmed with the host.</p>
        <label class="filter-field">
          <span>Wi-Fi</span>
          <select id="filter-wifi" name="wifi">
            <option value="">Any Wi-Fi</option>
            <option value="basic">Confirmed basic or fast</option>
            <option value="fast">Fast Wi-Fi only</option>
          </select>
        </label>
        <label class="filter-field">
          <span>Minimum rating</span>
          <select id="filter-rating" name="rating">
            <option value="">Any rating</option>
            <option value="4">4+</option>
            <option value="4.5">4.5+</option>
            <option value="5">5.0</option>
          </select>
        </label>
        <label class="filter-field">
          <span>Sort</span>
          <select id="filter-sort" name="sort">
            <option value="">Original order</option>
            <option value="rating">Highest rated</option>
            <option value="reviews">Most reviews</option>
            <option value="minimum">Shortest minimum stay</option>
          </select>
        </label>
      </div>
    </details>
    <p class="filter-helper" id="filter-fallback" hidden>Detailed stay facts are unavailable on this device. Basic search and shortlist still work.</p>
  </div>
` : "";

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
    ${deskFilterBar}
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

if (layout === "desk") {
  const resultsBar = staysSection.querySelector(".results-bar");
  const shortlistToggle = staysSection.querySelector("#shortlist-toggle");
  if (resultsBar && shortlistToggle) resultsBar.append(shortlistToggle);
  if (viewingShared) {
    const banner = element("p", "shared-shortlist-banner");
    banner.id = "shared-shortlist-banner";
    banner.setAttribute("role", "status");
    banner.textContent = "You're viewing a shortlist shared by link. It has not replaced the stays saved on this device. Your first save will update this device's list.";
    if (resultsBar) resultsBar.before(banner);
    else staysSection.prepend(banner);
  }
}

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

const deskFilterControls = layout === "desk" ? {
  essentials: document.querySelector("#essentials-toggle"),
  advanced: document.querySelector("#advanced-filters"),
  count: document.querySelector("#advanced-filter-count"),
  resultSummary: document.querySelector("#advanced-result-summary"),
  chips: document.querySelector("#advanced-chips"),
  fallback: document.querySelector("#filter-fallback"),
  pairs: document.querySelector("#filter-pairs"),
  meals: document.querySelector("#filter-meals"),
  daysOff: document.querySelector("#filter-days-off"),
  privateRoom: document.querySelector("#filter-private-room"),
  bikes: document.querySelector("#filter-bikes"),
  hasCautions: document.querySelector("#filter-has-cautions"),
  includeUnknown: document.querySelector("#filter-include-unknown"),
  wifi: document.querySelector("#filter-wifi"),
  rating: document.querySelector("#filter-rating"),
  sort: document.querySelector("#filter-sort"),
} : null;

function profilesAvailable() {
  try {
    return typeof stayFilterProfiles !== "undefined"
      && stayFilterProfiles !== null
      && typeof stayFilterProfiles === "object";
  } catch {
    return false;
  }
}

function activeDeskFilters() {
  const controls = deskFilterControls;
  if (!controls?.pairs) return null;
  return {
    pairs: controls.pairs.checked,
    meals: controls.meals.checked,
    daysOff: controls.daysOff.checked,
    privateRoom: controls.privateRoom.checked,
    bikes: controls.bikes.checked,
    hasCautions: controls.hasCautions.checked,
    includeUnknown: controls.includeUnknown.checked,
    wifi: controls.wifi.value,
    rating: controls.rating.value === "" ? null : Number(controls.rating.value),
    sort: controls.sort.value,
  };
}

function countDeskFilters(filters) {
  if (!filters) return 0;
  return [
    filters.pairs,
    filters.meals,
    filters.daysOff,
    filters.privateRoom,
    filters.bikes,
    filters.hasCautions,
    filters.includeUnknown,
    filters.wifi !== "",
    filters.rating != null,
  ].filter(Boolean).length;
}

function filterChips(filters) {
  const chips = [];
  if (filters.pairs) chips.push("Pairs");
  if (filters.meals) chips.push("3 meals");
  if (filters.daysOff) chips.push("2+ off");
  if (filters.privateRoom) chips.push("Private room");
  if (filters.bikes) chips.push("Bikes");
  if (filters.hasCautions) chips.push("Cautions");
  if (filters.includeUnknown) chips.push("Include unconfirmed");
  if (filters.wifi === "fast") chips.push("Fast Wi-Fi");
  else if (filters.wifi === "basic") chips.push("Wi-Fi");
  if (filters.rating != null) chips.push(`${filters.rating}+`);
  return chips;
}

function essentialsActive() {
  const controls = deskFilterControls;
  if (!controls?.pairs) return false;
  return controls.pairs.checked
    && controls.meals.checked
    && controls.daysOff.checked
    && controls.wifi.value === "basic"
    && controls.rating.value === "4"
    && !controls.privateRoom.checked
    && !controls.bikes.checked
    && !controls.hasCautions.checked
    && !controls.includeUnknown.checked;
}

function syncEssentialsPressed() {
  deskFilterControls?.essentials?.setAttribute("aria-pressed", String(essentialsActive()));
}

function updateAdvancedMeta(resultCount = null) {
  const controls = deskFilterControls;
  if (!controls?.count) return;
  const filters = activeDeskFilters();
  const count = countDeskFilters(filters);
  controls.count.textContent = count > 0 ? String(count) : "";
  controls.advanced?.classList.toggle("has-active-filters", count > 0);

  if (controls.resultSummary) {
    const showSummary = count > 0 && resultCount != null;
    controls.resultSummary.hidden = !showSummary;
    controls.resultSummary.textContent = showSummary
      ? `${resultCount} ${resultCount === 1 ? "result" : "results"} · ${count} ${count === 1 ? "filter" : "filters"}`
      : "";
  }
  if (controls.chips) {
    controls.chips.hidden = count === 0;
    controls.chips.replaceChildren(...(count ? filterChips(filters) : []).map((text) => element("span", "filter-chip", text)));
  }
  syncEssentialsPressed();
}

function applyEssentials() {
  const controls = deskFilterControls;
  if (!controls?.pairs) return;
  controls.pairs.checked = true;
  controls.meals.checked = true;
  controls.daysOff.checked = true;
  controls.privateRoom.checked = false;
  controls.bikes.checked = false;
  controls.hasCautions.checked = false;
  controls.includeUnknown.checked = false;
  controls.wifi.value = "basic";
  controls.rating.value = "4";
}

function clearEssentialsValues() {
  const controls = deskFilterControls;
  if (!controls?.pairs) return;
  controls.pairs.checked = false;
  controls.meals.checked = false;
  controls.daysOff.checked = false;
  controls.wifi.value = "";
  controls.rating.value = "";
}

function resetDeskFilters() {
  const controls = deskFilterControls;
  if (!controls?.pairs) return;
  for (const control of [controls.pairs, controls.meals, controls.daysOff, controls.privateRoom, controls.bikes, controls.hasCautions, controls.includeUnknown]) {
    control.checked = false;
  }
  controls.wifi.value = "";
  controls.rating.value = "";
  controls.sort.value = "";
  if (controls.advanced) {
    controls.advanced.open = false;
    const body = controls.advanced.querySelector(".advanced-body");
    if (body) body.hidden = true;
  }
}

function matchesDeskFilters(stay, filters, profile) {
  if (filters.pairs && stay.pairs !== true) return false;

  if (filters.meals && !(profile && profile.mealsPerDay >= 3 && profile.mealsEveryDay === true)) return false;
  if (filters.daysOff && !(profile && profile.daysOffPerWeek >= 2)) return false;

  const privateRoom = profile ? profile.privateRoom : null;
  if (filters.privateRoom && privateRoom !== true && !(filters.includeUnknown && privateRoom === null)) return false;

  const bikes = profile ? profile.bikes : null;
  if (filters.bikes && bikes !== true && !(filters.includeUnknown && bikes === null)) return false;

  if (filters.hasCautions && !(profile && Array.isArray(profile.cautions) && profile.cautions.length > 0)) return false;

  if (filters.wifi) {
    const wifi = profile ? profile.wifi : null;
    if (wifi === false) return false;
    if (wifi === null) {
      if (!filters.includeUnknown) return false;
    } else if (filters.wifi === "fast" && profile.wifiQuality !== "fast") {
      return false;
    }
  }

  if (filters.rating != null) {
    const rating = profile ? Number(profile.rating) : NaN;
    if (!Number.isFinite(rating) || rating < filters.rating) return false;
  }

  return true;
}

function minimumDays(stay, profile) {
  if (profile && Number.isFinite(Number(profile.minDays))) return Number(profile.minDays);
  const match = /(\d+)\s*(day|week)/i.exec(stay.minimum || "");
  if (!match) return null;
  return Number(match[1]) * (match[2].toLowerCase() === "week" ? 7 : 1);
}

function sortStays(items, sort) {
  if (!sort) return items;
  const profiles = new Map();
  const profileOf = (stay) => {
    if (!profiles.has(stay.id)) profiles.set(stay.id, stayProfile(stay));
    return profiles.get(stay.id);
  };
  const valueOf = (stay) => {
    const profile = profileOf(stay);
    if (sort === "rating") return profile && Number.isFinite(Number(profile.rating)) ? Number(profile.rating) : null;
    if (sort === "reviews") return profile && Number.isFinite(Number(profile.reviewCount)) ? Number(profile.reviewCount) : null;
    if (sort === "minimum") return minimumDays(stay, profile);
    return null;
  };
  return items
    .map((stay, index) => ({ stay, index, value: valueOf(stay) }))
    .sort((a, b) => {
      if (a.value == null && b.value == null) return a.index - b.index;
      if (a.value == null) return 1;
      if (b.value == null) return -1;
      const diff = sort === "minimum" ? a.value - b.value : b.value - a.value;
      return diff || a.index - b.index;
    })
    .map((entry) => entry.stay);
}

const photoDialog = document.querySelector("#stay-photo-dialog");
const photoDialogImage = document.querySelector("#stay-photo-image");
const photoDialogCaption = document.querySelector("#stay-photo-caption");
const photoDialogPlace = document.querySelector("#stay-photo-place");
const photoDialogCount = document.querySelector("#stay-photo-count");
const photoDialogSource = document.querySelector("#stay-photo-source");
const photoDialogStage = photoDialog?.querySelector(".photo-stage") || null;
const photoDialogPrint = photoDialog?.querySelector(".photo-print") || null;
let photoTrigger = null;
let photoLock = false;
let photoOverflow = "";

function photoNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? Math.round(number) : 0;
}

function paintPhotoDialogSlide(slide, index, total) {
  const { stay, record } = slide;
  const source = record?.src || "";
  if (!source) return false;

  const width = photoNumber(record?.width) || 640;
  const height = photoNumber(record?.height) || 480;
  const ratio = width / height;
  const alt = typeof record?.alt === "string" && record.alt.trim() ? record.alt : stay.title;

  // Sizes first, then the full srcSet, then src: the browser can pick the
  // record's real 243/320/640 file without first downloading the wrong one.
  const sizes = typeof record?.sizes === "string" && record.sizes.trim()
    ? record.sizes.trim()
    : `${width}px`;
  const srcSet = record?.srcSet || record?.srcset;
  photoDialogImage.sizes = sizes;
  if (typeof srcSet === "string" && srcSet.trim()) photoDialogImage.srcset = srcSet.trim();
  else photoDialogImage.removeAttribute("srcset");
  photoDialogImage.src = source;
  photoDialogImage.alt = alt;
  photoDialogImage.width = width;
  photoDialogImage.height = height;
  photoDialogImage.decoding = "async";

  // Old versions wrote inline image widths. Those are deliberately cleared;
  // the print wrapper now carries the intrinsic size for every slide.
  photoDialogImage.style.removeProperty("width");
  photoDialogImage.style.removeProperty("max-width");
  photoDialogImage.style.removeProperty("height");
  if (photoDialogPrint) {
    photoDialogPrint.style.setProperty("--photo-w", `${width}px`);
    photoDialogPrint.style.setProperty("--photo-ar", String(ratio));
  }

  photoDialogCaption.textContent = stay.title;
  if (photoDialogPlace) {
    photoDialogPlace.textContent = [stay.place, stay.country].filter(Boolean).join(", ");
  }
  if (photoDialogCount) photoDialogCount.textContent = `${index + 1} of ${total}`;
  if (photoDialogSource) {
    photoDialogSource.href = slide.sourceUrl || listingUrl(stay);
    photoDialogSource.textContent = "Source & current terms";
    photoDialogSource.title = `Open the Worldpackers listing for ${stay.title}`;
    photoDialogSource.setAttribute("aria-label", "Source & current terms (opens in a new tab)");
  }
  if (photoDialogStage) photoDialogStage.setAttribute("aria-label", `Photo ${index + 1} of ${total}: ${alt}`);
  photoDialog.dataset.photoIndex = String(index);
  return true;
}

function openStayPhoto(link, stay) {
  if (!photoDialog || !photoDialogImage || typeof photoDialog.showModal !== "function") return;
  const record = stayPhotoRecord(stay.id);
  const thumb = link.querySelector("img");
  const source = record?.src || thumb?.currentSrc || thumb?.src || "";
  if (!source) return;

  let slides = photoSlides;
  let index = photoSlideIndex(stay.id);
  if (index < 0) {
    // Manifest missing or damaged: keep the one photo the same way the old
    // viewer did, and give the gallery a real record for just that link.
    const fallback = {
      src: source,
      srcSet: record?.srcSet || record?.srcset || thumb?.getAttribute("srcset") || "",
      width: photoNumber(record?.width) || photoNumber(thumb?.naturalWidth),
      height: photoNumber(record?.height) || photoNumber(thumb?.naturalHeight),
      alt: record?.alt || thumb?.alt || stay.title,
    };
    slides = [{
      id: stay.id,
      stay,
      record: fallback,
      sourceUrl: stayProfile(stay)?.sourceUrl || listingUrl(stay),
    }];
    index = 0;
  }

  const slide = slides[index];
  if (!slide || !paintPhotoDialogSlide(slide, index, slides.length)) return;

  photoTrigger = link;
  try {
    photoDialog.showModal();
  } catch {
    photoTrigger = null;
    return;
  }
  if (!photoLock) {
    photoOverflow = document.body.style.overflow;
    photoLock = true;
    document.body.style.overflow = "hidden";
  }
  document.dispatchEvent(new CustomEvent("trip:photo-open", {
    detail: { dialog: photoDialog, trigger: link, slides, index },
  }));
}

if (layout === "desk" && photoDialog) {
  staysSection.addEventListener("click", (event) => {
    const link = event.target.closest(".stay-photo-link");
    if (!link || typeof photoDialog.showModal !== "function") return;
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const stay = stays.find((item) => item.id === link.dataset.stayPhoto);
    if (!stay) return;
    event.preventDefault();
    openStayPhoto(link, stay);
  });

  photoDialog.addEventListener("close", () => {
    if (photoLock) {
      document.body.style.overflow = photoOverflow;
      photoLock = false;
    }
    document.dispatchEvent(new CustomEvent("trip:photo-close", { detail: { dialog: photoDialog } }));
    const target = photoTrigger?.isConnected ? photoTrigger : document.querySelector("#stay-search");
    photoTrigger = null;
    target?.focus?.({ preventScroll: true });
  });
}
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

function renderStays(animateChange = false, reason = "") {
  if (animateChange) signalPostcards(staysSection, "before-results");
  for (const details of staysSection.querySelectorAll("[data-stay-details]")) {
    if (details.open) expandedStays.add(details.dataset.stayDetails);
    else expandedStays.delete(details.dataset.stayDetails);
  }
  for (const details of staysSection.querySelectorAll("[data-stay-insight]")) {
    if (details.open) expandedInsights.add(details.dataset.stayInsight);
    else expandedInsights.delete(details.dataset.stayInsight);
  }
  const words = normalize(search.value).trim().split(/\s+/).filter(Boolean);
  const selectedCountry = country.value;
  const onlySaved = shortlist.getAttribute("aria-pressed") === "true";
  const deskFilters = layout === "desk" ? activeDeskFilters() : null;
  const filtersActive = countDeskFilters(deskFilters) > 0;
  const sortActive = Boolean(deskFilters?.sort);
  const defaultView = !words.length && !selectedCountry && !onlySaved && !filtersActive;
  const shortlistView = layout === "postcards" && onlySaved;
  const profiles = new Map();
  const profileOf = (stay) => {
    if (!profiles.has(stay.id)) profiles.set(stay.id, stayProfile(stay));
    return profiles.get(stay.id);
  };

  function matches(stay) {
    if (shortlistView) return saved.has(stay.id);
    if (onlySaved && !saved.has(stay.id)) return false;
    if (selectedCountry === "outside" && !stay.outside) return false;
    if (selectedCountry && selectedCountry !== "outside" && selectedCountry !== stay.country) return false;
    const extra = layout === "postcards" ? stayDetails[stay.id] : null;
    const terms = extra ? [...stayTerms(stay), stay.fee, extra.maximum, extra.planningNote, ...(extra.requirements ?? [])] : [];
    const parts = [stay.title, stay.place, stay.country, stay.type, stay.description, stay.minimum, stay.fee, extra?.overview, extra?.work, extra?.lodging, extra?.meals, ...terms];
    if (layout === "desk") {
      const profile = profileOf(stay);
      if (profile) parts.push(...profileSearchParts(profile));
    }
    const searchable = normalize(parts.join(" "));
    if (!words.every((word) => searchable.includes(word))) return false;
    if (layout === "desk" && deskFilters && !matchesDeskFilters(stay, deskFilters, profileOf(stay))) return false;
    return true;
  }

  const inEurope = sortStays(europeanStays.filter(matches), deskFilters?.sort || "");
  const elsewhere = sortStays(otherStays.filter(matches), deskFilters?.sort || "");
  const count = inEurope.length + (defaultView ? 0 : elsewhere.length);
  const resultText = defaultView ? `${inEurope.length} stays in Europe` : `${count} ${count === 1 ? "result" : "results"}`;
  resultsCount.textContent = shortlistView
    ? `${count} saved ${count === 1 ? "stay" : "stays"} · Saved in this browser`
    : resultText;
  shortlistCount.textContent = saved.size;
  if (layout === "desk") updateAdvancedMeta(count);
  document.dispatchEvent(new CustomEvent("trip:before-render", {
    detail: { layout, animate: animateChange, reason },
  }));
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
  } else if (layout === "desk") {
    resetFilters.hidden = defaultView && !sortActive;
    resetFilters.textContent = onlySaved && saved.size === 0 ? "Browse stays" : "Clear filters";
    copyShortlistHere.hidden = !onlySaved || count === 0;
    resultsActions.hidden = resetFilters.hidden && copyShortlistHere.hidden;
    shortlistCopyNotice.textContent = "";
  }

  for (const button of document.querySelectorAll("[data-map-country]")) {
    button.setAttribute("aria-pressed", String(button.dataset.mapCountry === selectedCountry));
  }
  if (animateChange) signalPostcards(staysSection, "results");
  document.dispatchEvent(new CustomEvent("trip:render", { detail: { layout, animate: animateChange, reason } }));
}

function toggleSave(event) {
  const button = event.target.closest("[data-save]");
  if (!button) return;
  const id = button.dataset.save;
  const wasSaved = saved.delete(id);
  if (!wasSaved) saved.add(id);

  const stay = stays.find((item) => item.id === id);
  const wasViewingShared = viewingShared;
  if (wasViewingShared) {
    viewingShared = false;
    removeSharedBanner();
  }
  let message = `${stay.title} ${wasSaved ? "removed from" : "added to"} your shortlist.`;
  if (wasViewingShared) message += " This is now your list on this device.";
  let stored = true;
  try {
    localStorage.setItem(storageKey, JSON.stringify([...saved]));
  } catch {
    stored = false;
    message += " This browser could not store the change; it applies only in this tab for now.";
  }
  showSaveNotice(message, !stored);

  if (wasSaved && shortlist.getAttribute("aria-pressed") === "true") {
    const selector = layout === "postcards" ? ".stay-card > [data-save]" : "[data-save]";
    const primaryButton = button.closest(".stay-card")?.querySelector(":scope > [data-save]") || button;
    const index = [...document.querySelectorAll(selector)].indexOf(primaryButton);
    renderStays(true, "shortlist");
    const remaining = document.querySelectorAll(selector);
    (remaining[index] || remaining[index - 1] || shortlist).focus();
  } else {
    for (const related of staysSection.querySelectorAll(`[data-save="${id}"]`)) updateSaveButton(related);
    shortlistCount.textContent = saved.size;
    signalPostcards(button, "bookmark");
  }
  signalPostcards(shortlistCount, "shortlist-count", { added: !wasSaved });
  if (layout === "desk") {
    document.dispatchEvent(new CustomEvent("trip:bookmark", {
      detail: { button, added: !wasSaved, stayId: id },
    }));
  }
  updateShare();
}

function showSaveNotice(message, failed = false) {
  saveNotice.textContent = message;
  saveNotice.classList.toggle("save-notice-error", failed);
  saveNotice.classList.toggle("visually-hidden", !failed);
}

function removeSharedBanner() {
  document.querySelector("#shared-shortlist-banner")?.remove();
}

search.addEventListener("input", () => renderStays(false, "search"));
country.addEventListener("change", () => renderStays(true, "country"));
shortlist.addEventListener("click", () => {
  shortlist.setAttribute("aria-pressed", String(shortlist.getAttribute("aria-pressed") !== "true"));
  renderStays(true, "shortlist");
});
staysSection.addEventListener("click", toggleSave);
resetFilters.addEventListener("click", () => {
  if (layout === "desk") {
    search.value = "";
    country.value = "";
    shortlist.setAttribute("aria-pressed", "false");
    resetDeskFilters();
  } else if (shortlist.getAttribute("aria-pressed") === "true") {
    shortlist.setAttribute("aria-pressed", "false");
  } else {
    search.value = "";
    country.value = "";
  }
  renderStays(true, "reset");
  search.focus();
});

if (deskFilterControls?.essentials) {
  if (deskFilterControls.advanced) {
    const advanced = deskFilterControls.advanced;
    const advancedBody = advanced.querySelector(".advanced-body");
    const syncAdvancedBody = () => {
      if (advancedBody) advancedBody.hidden = !advanced.open;
    };
    advanced.addEventListener("toggle", syncAdvancedBody);
    advanced.open = false;
    syncAdvancedBody();
  }
  if (deskFilterControls.fallback) deskFilterControls.fallback.hidden = profilesAvailable();
  updateAdvancedMeta();

  deskFilterControls.essentials.addEventListener("click", () => {
    if (essentialsActive()) clearEssentialsValues();
    else applyEssentials();
    renderStays(true, "filters");
  });

  const advancedControls = [
    deskFilterControls.pairs,
    deskFilterControls.meals,
    deskFilterControls.daysOff,
    deskFilterControls.privateRoom,
    deskFilterControls.bikes,
    deskFilterControls.hasCautions,
    deskFilterControls.includeUnknown,
    deskFilterControls.wifi,
    deskFilterControls.rating,
  ];
  for (const control of advancedControls) {
    if (!control) continue;
    control.addEventListener("change", () => {
      renderStays(true, "filters");
    });
  }

  deskFilterControls.sort?.addEventListener("change", () => {
    renderStays(true, "sort");
  });
}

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
} else if (layout === "atlas" && ideas) {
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
if (decisionArea && !decisionArea.childElementCount) {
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
        ${layout === "desk"
          ? '<p class="share-hint">Saved on this device · Copy for the group</p>'
          : layout === "postcards"
            ? '<p class="share-hint">Saved in this browser. Copy the shortlist to send it to your friends.</p>'
            : ""}
        <textarea id="share-list" rows="3" readonly></textarea>
        <button type="button" class="control" id="copy-shortlist">Copy shortlist</button>
      </div>
      ${layout === "desk" ? '<p class="share-views">Other views: <a href="./atlas/">Atlas</a>, <a href="./postcards/">Postcards</a></p>' : ""}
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
  const hadShortlistParam = url.searchParams.has("shortlist");
  url.hash = "";
  url.search = "";
  if ((viewingShared || hadShortlistParam) && saved.size > 0) {
    url.searchParams.set("shortlist", [...saved].join(","));
  }
  document.querySelector("#share-link-block").hidden = local;
  document.querySelector("#share-local").hidden = !local;
  shareUrl.value = url.href;
  const lines = stays.filter((stay) => saved.has(stay.id)).map((stay) => `${stay.title} — ${listingUrl(stay)}`);
  document.querySelector("#share-list-block").hidden = lines.length === 0;
  const copyLines = ["Europe 2027 shortlist", "Saved on this device · Copy for the group"];
  if (!local) copyLines.push(`Share link — ${shareUrl.value}`);
  shareList.value = [...copyLines, ...lines].join("\n");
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

window.addEventListener("storage", (event) => {
  if (event.key !== storageKey) return;
  let ids = [];
  try {
    ids = JSON.parse(event.newValue || "[]");
  } catch {
    ids = [];
  }
  saved = new Set(Array.isArray(ids) ? ids.filter((id) => stays.some((stay) => stay.id === id)) : []);
  viewingShared = false;
  removeSharedBanner();
  const focusedSave = document.activeElement?.closest?.("[data-save]");
  const focusId = focusedSave?.dataset.save;
  for (const button of staysSection.querySelectorAll("[data-save]")) updateSaveButton(button);
  shortlistCount.textContent = saved.size;
  updateShare();
  if (shortlist.getAttribute("aria-pressed") === "true") renderStays(true, "shortlist");
  if (focusId) {
    const target = staysSection.querySelector(`[data-save="${focusId}"]`);
    if (target) target.focus({ preventScroll: true });
    else if (shortlist.getAttribute("aria-pressed") === "true") shortlist.focus({ preventScroll: true });
  }
  showSaveNotice("Shortlist updated from another tab.");
});

renderStays();
if (layout === "postcards") revealLinkedStay();
updateShare();
