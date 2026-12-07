#!/usr/bin/env node
// Builds stay-reviews.js from dated snapshots of public Worldpackers review pages.
//
//   node scripts/build-stay-reviews.mjs               # parse snapshots, write stay-reviews.js
//   node scripts/build-stay-reviews.mjs --check       # validate only, write nothing
//   node scripts/build-stay-reviews.mjs --from-html   # treat snapshots as saved page HTML
//   node scripts/build-stay-reviews.mjs --fetch       # try live pages first (usually Cloudflare-blocked)
//   node scripts/build-stay-reviews.mjs --selftest    # exercise the HTML/text parser
//
// Snapshots live in .impeccable/research/review-cache/<id>.txt (git-ignored).
// They hold the header figures and the retained reviews, copied verbatim from the
// public page. Nothing in this repo claims the numbers are live: every entry
// carries the UTC timestamp of the snapshot it came from.
//
// No login, no cookies, no challenge solving. Only public pages are read.

import { readFile, writeFile, readdir, mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const STAYS_FILE = path.join(ROOT, "stays.js");
const OUT_FILE = path.join(ROOT, "stay-reviews.js");
const CACHE_DIR = path.join(ROOT, ".impeccable/research/review-cache");

const ORIGIN = "https://www.worldpackers.com";
const EXCERPT_LIMIT = 300;
const MAX_REVIEWS = 2;
const MAX_SNAPSHOT_AGE_DAYS = 400; // relative dates older than this are noted, not dropped

const args = new Set(process.argv.slice(2));
const flag = (name) => args.has(`--${name}`);
const opt = (name) => {
  const hit = process.argv.slice(2).find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : undefined;
};

/* ------------------------------------------------------------------ *
 * Text plumbing
 * ------------------------------------------------------------------ */

const ENTITIES = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ",
  hellip: "…", mdash: "—", ndash: "–", rsquo: "’", lsquo: "‘",
  rdquo: "”", ldquo: "“", middot: "·", bull: "•",
};

const decodeEntities = (s) =>
  s.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (all, body) => {
    if (body[0] === "#") {
      const code = body[1].toLowerCase() === "x"
        ? parseInt(body.slice(2), 16)
        : parseInt(body.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : all;
    }
    return ENTITIES[body.toLowerCase()] ?? all;
  });

// Removes comments, scripts and styles, then tags. Unknown markup degrades to
// its text instead of throwing, so an unexpected template change can never turn
// page furniture into a fake quote.
export function htmlToText(html) {
  return decodeEntities(
    html
      .replace(/<!--[\s\S]*?-->/g, "\n")
      .replace(/<script\b[\s\S]*?<\/script\s*>/gi, "\n")
      .replace(/<style\b[\s\S]*?<\/style\s*>/gi, "\n")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/(p|div|li|h[1-6]|section|article|blockquote)>/gi, "\n\n")
      .replace(/<[^>]+>/g, " ")
      .replace(/\r\n?/g, "\n")
  )
    .split("\n")
    .map((line) => line.replace(/[ \t\u00a0]+/g, " ").trim())
    .join("\n");
}

const DAYS = { day: 1, week: 7, month: 30, year: 365 };
const RELATIVE_RE =
  /^(?:about |almost |over |more than |nearly )?(\d+|a|an|one|two|three|four|five|six|seven|eight|nine|ten)\s+(second|minute|hour|day|week|month|year)s?\s+ago$/i;
const WORD_NUM = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };

// Rough age in days, only ever used to check "newest first" ordering and to
// flag stale snapshots. The displayed string always stays exactly as published.
export function relativeAgeDays(text) {
  const m = RELATIVE_RE.exec(String(text).trim());
  if (!m) return null;
  const n = /^\d+$/.test(m[1]) ? Number(m[1]) : WORD_NUM[m[1].toLowerCase()];
  if (!n) return null;
  if (m[2].toLowerCase() === "second") return n / 86400;
  if (m[2].toLowerCase() === "minute") return n / 1440;
  if (m[2].toLowerCase() === "hour") return n / 24;
  return n * DAYS[m[2].toLowerCase()];
}

/* ------------------------------------------------------------------ *
 * Snapshot parsing
 * ------------------------------------------------------------------ */

const CACHE_LINE = /^(sourceUrl|fetchedAt|reviewCount|rating|sourceLabel|dimension|theme|review):\s*(.*)$/;
const REVIEW_FIELD = /^(country|rating|date|text)=/;

function parseKeyValueSnapshot(body, file) {
  const snap = { dimensions: [], themes: [], reviews: [], sourceUrl: null, checkedAt: null };
  const problems = [];

  for (const rawLine of body.split("\n")) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const m = CACHE_LINE.exec(line);
    if (!m) {
      problems.push(`unrecognised line in ${file}: ${line.slice(0, 60)}`);
      continue;
    }
    const [, key, value] = m;
    if (key === "sourceUrl") snap.sourceUrl = value;
    else if (key === "fetchedAt") snap.checkedAt = value;
    else if (key === "reviewCount") snap.reviewCount = Number(value);
    else if (key === "rating") snap.rating = Number(value);
    else if (key === "sourceLabel") snap.sourceLabel = value;
    else if (key === "dimension") {
      const [label, rating] = value.split("|");
      snap.dimensions.push({ label: label.trim(), rating: Number(rating) });
    } else if (key === "theme") {
      const [label, count] = value.split("|");
      snap.themes.push({ label: label.trim(), count: Number(count) });
    } else if (key === "review") {
      if (value.trim() === "none") continue;
      const review = {};
      // text= is always last, so split only on the first three delimiters.
      const parts = value.split("|");
      for (const part of parts) {
        if (!REVIEW_FIELD.test(part)) {
          // A pipe inside the review text is legitimate; glue it back on.
          if (review.text !== undefined) review.text += `|${part}`;
          continue;
        }
        const at = part.indexOf("=");
        review[part.slice(0, at)] = part.slice(at + 1);
      }
      if (review.text) review.text = review.text.trim();
      if (review.rating !== undefined) review.rating = Number(review.rating);
      snap.reviews.push(review);
    }
  }

  return { snap, problems };
}

// Fallback reader for a saved public page (HTML or rendered text). Only the
// published markers are trusted; everything else is ignored.
export function parsePageSnapshot(raw, file = "snapshot") {
  const text = htmlToText(raw);
  const lines = text.split("\n").map((l) => l.trim());
  const snap = { dimensions: [], themes: [], reviews: [], sourceUrl: null, checkedAt: null };

  const countAt = lines.findIndex((l) => /^#*\s*(\d+)\s+Reviews?$/.test(l));
  if (countAt === -1) return { snap, problems: [`${file}: no "N Reviews" heading found`] };
  snap.reviewCount = Number(/(\d+)/.exec(lines[countAt])[1]);

  const transformAt = lines.findIndex((l) => /How this experience will transform you/i.test(l));
  const firstReviewAt = lines.findIndex((l) => /About the experience in:/i.test(l));
  const headerEnd = Math.min(
    ...[transformAt, firstReviewAt].filter((i) => i > countAt).concat([lines.length])
  );

  for (let i = countAt + 1; i < headerEnd; i++) {
    const line = lines[i];
    if (!line) continue;
    if (snap.rating === undefined && /^\d(?:\.\d)?$/.test(line)) {
      snap.rating = Number(line);
      continue;
    }
    const next = lines.slice(i + 1).find((l) => l);
    if (!next || !/^\d(?:\.\d)?$/.test(next)) continue;
    if (/^#|Reviews?$|transform you|Sustainable Development Goals|About the experience/i.test(line)) continue;
    if (line.length > 60) continue;
    snap.dimensions.push({ label: line, rating: Number(next) });
    i = lines.indexOf(next, i + 1);
  }

  if (transformAt !== -1) {
    for (let i = transformAt + 1; i < lines.length; i++) {
      const line = lines[i];
      if (/Sustainable Development Goals|About the experience/i.test(line)) break;
      const m = /^(?:[-•*]\s*)?(\d+)\s+(.+)$/.exec(line);
      if (m) snap.themes.push({ label: m[2].trim(), count: Number(m[1]) });
    }
  }

  const chunks = text.split(/^#*\s*About the experience in:.*$/m).slice(1);
  for (const chunk of chunks) {
    const body = chunk.split("\n").map((l) => l.trim()).filter(Boolean);
    if (body.length < 3) continue;
    const country = body[0];
    const rating = Number(body[1]);
    if (!Number.isFinite(rating) || rating < 1 || rating > 5) continue;
    const dateIdx = body.findIndex((l) => relativeAgeDays(l) !== null);
    if (dateIdx < 2) continue;
    const textLines = body.slice(2, dateIdx).filter((l) => l !== "---").join(" ");
    if (!textLines) continue;
    snap.reviews.push({ country, rating, date: body[dateIdx], text: textLines });
  }

  return { snap, problems: [] };
}

/* ------------------------------------------------------------------ *
 * Validation
 * ------------------------------------------------------------------ */

const round1 = (n) => Math.round(n * 10) / 10;

export function makeExcerpt(text, limit = EXCERPT_LIMIT) {
  if (text.length <= limit) return text;
  let cut = text.slice(0, limit - 1);
  const space = cut.lastIndexOf(" ");
  if (space > limit * 0.6) cut = cut.slice(0, space);
  return `${cut.replace(/[\s,;:.!?-]+$/, "")}…`;
}

function validate(id, snap, file) {
  const errors = [];
  const notes = [];
  const require_ = (ok, msg) => { if (!ok) errors.push(`${id} (${file}): ${msg}`); };

  require_(/^\d{5,7}$/.test(id), "id is not numeric");
  require_(typeof snap.sourceUrl === "string" && snap.sourceUrl.startsWith(`${ORIGIN}/positions/${id}/reviews`), "sourceUrl is not the public reviews page");
  require_(typeof snap.checkedAt === "string" && !Number.isNaN(Date.parse(snap.checkedAt)), "checkedAt is not an ISO timestamp");
  require_(Number.isInteger(snap.reviewCount) && snap.reviewCount >= 0, "reviewCount is not a non-negative integer");
  require_(Number.isFinite(snap.rating) && snap.rating >= 1 && snap.rating <= 5, "rating is outside 1–5");
  if (snap.reviewCount === 0) {
    require_(snap.reviews.length === 0, "reviewCount is 0 but reviews exist");
    require_(snap.dimensions.length === 0, "reviewCount is 0 but dimensions exist");
  }
  require_(snap.reviews.length <= MAX_REVIEWS, `more than ${MAX_REVIEWS} reviews`);

  for (const d of snap.dimensions) {
    require_(typeof d.label === "string" && d.label.length > 0 && d.label.length <= 60, "dimension label missing or too long");
    require_(Number.isFinite(d.rating) && d.rating >= 1 && d.rating <= 5, `dimension "${d.label}" rating outside 1–5`);
  }
  for (const t of snap.themes) {
    require_(typeof t.label === "string" && t.label.length > 0, "theme label missing");
    require_(Number.isInteger(t.count) && t.count > 0, `theme "${t.label}" count is not a positive integer`);
  }

  let previousAge = -Infinity;
  for (const r of snap.reviews) {
    require_(typeof r.country === "string" && r.country.length > 0 && r.country.length <= 40, "review country missing");
    require_(Number.isFinite(r.rating) && r.rating >= 1 && r.rating <= 5, "review rating outside 1–5");
    require_(relativeAgeDays(r.date) !== null, `unparsable relative date: ${r.date}`);
    require_(typeof r.text === "string" && r.text.length >= 20, "review text missing");
    if (r.text) require_(r.text.length <= 2000, "review text unexpectedly long (possible page furniture)");

    const age = relativeAgeDays(r.date);
    if (age !== null) {
      if (age < previousAge) errors.push(`${id}: reviews are not newest-first (${r.date} after a newer one)`);
      previousAge = age;
      if (age > MAX_SNAPSHOT_AGE_DAYS) notes.push(`${id}: latest kept review is ${r.date}`);
    }
  }

  if (snap.reviewCount === 0 && snap.reviews.length === 0) notes.push(`${id}: no public reviews`);
  else if (snap.reviews.length < MAX_REVIEWS) notes.push(`${id}: only ${snap.reviews.length} usable recent review(s)`);
  if (snap.themes.length === 0 && snap.reviewCount > 0) notes.push(`${id}: no transform highlights published`);

  return { errors, notes };
}

/* ------------------------------------------------------------------ *
 * Output
 * ------------------------------------------------------------------ */

const q = (value) => JSON.stringify(value);

function renderEntry(id, snap) {
  const reviews = snap.reviews.map((r) => {
    const excerpt = makeExcerpt(r.text);
    const sourceUrl = snap.sourceUrl;
    return [
      "      {",
      `        country: ${q(r.country)},`,
      `        rating: ${r.rating},`,
      `        relativeDate: ${q(r.date)},`,
      `        text: ${q(r.text)},`,
      `        excerpt: ${q(excerpt)},`,
      `        sourceUrl: ${q(sourceUrl)},`,
      "      },",
    ].join("\n");
  }).join("\n");

  const dimensions = snap.dimensions
    .map((d) => `      { label: ${q(d.label)}, rating: ${d.rating} },`)
    .join("\n");
  const themes = snap.themes
    .map((t) => `      { label: ${q(t.label)}, count: ${t.count} },`)
    .join("\n");

  return [
    `  ${q(id)}: {`,
    `    checkedAt: ${q(snap.checkedAt)},`,
    `    sourceUrl: ${q(snap.sourceUrl)},`,
    `    rating: ${round1(snap.rating)},`,
    `    reviewCount: ${snap.reviewCount},`,
    `    sourceLabel: ${q(snap.sourceLabel || "Worldpackers volunteer reviews")},`,
    dimensions ? `    dimensions: [\n${dimensions}\n    ],` : "    dimensions: [],",
    themes ? `    themes: [\n${themes}\n    ],` : "    themes: [],",
    reviews ? `    reviews: [\n${reviews}\n    ],` : "    reviews: [],",
    "  },",
  ].join("\n");
}

const BANNER = `// Public review snapshots for the stays in stays.js.
// Generated by scripts/build-stay-reviews.mjs — do not hand-edit.
// Each entry is a dated reading of a public Worldpackers reviews page, not live data.
// Quoted text is copied from the source; relative dates are left exactly as published.
`;

function renderFile(order, snapshots) {
  const body = order.map((id) => renderEntry(id, snapshots[id])).join("\n\n");
  return `${BANNER}\nconst stayReviewSnapshots = {\n${body}\n};\n`;
}

/* ------------------------------------------------------------------ *
 * stays.js ids
 * ------------------------------------------------------------------ */

export function parseStayIds(source) {
  const ids = [];
  const re = /\bid:\s*"(\d{4,7})"/g;
  let m;
  while ((m = re.exec(source))) ids.push(m[1]);
  return ids;
}

// Snapshot files may cover stays that stays.js has not shipped yet. Any id with
// a snapshot but no stays.js entry is appended rather than dropped.
async function discoverCacheIds(cacheDir) {
  let entries;
  try {
    entries = await readdir(cacheDir);
  } catch {
    return [];
  }
  return entries
    .map((name) => /^(\d{4,7})\.(?:txt|html)$/.exec(name))
    .filter(Boolean)
    .map((m) => m[1])
    .sort((a, b) => Number(a) - Number(b) || a.localeCompare(b));
}

// Key order of the manifest already on disk, so appending stays does not rewrite
// the bytes of entries that did not change.
async function readManifestOrder(file) {
  try {
    const js = await readFile(file, "utf8");
    return [...js.matchAll(/^ {2}"(\d{4,7})": \{$/gm)].map((m) => m[1]);
  } catch {
    return [];
  }
}

/* ------------------------------------------------------------------ *
 * Fetch (opt-in, politely sequential)
 * ------------------------------------------------------------------ */

const sleep = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

async function fetchPaginated(id) {
  const url = `${ORIGIN}/positions/${id}/reviews`;
  // One request every 3s, sequential, no retries and no challenge handling.
  const res = await fetch(url, {
    headers: { accept: "text/html", "user-agent": "stay-reviews-build/1.0 (public snapshot; contact site owner)" },
  });
  const body = await res.text();
  return { url, status: res.status, ok: res.ok, body };
}

/* ------------------------------------------------------------------ *
 * Main
 * ------------------------------------------------------------------ */

async function main() {
  if (flag("selftest")) return selftest();

  const cacheDir = path.resolve(opt("cache") || CACHE_DIR);
  const outFile = path.resolve(opt("out") || OUT_FILE);
  const staysFile = path.resolve(opt("stays") || STAYS_FILE);
  const fromHtml = flag("from-html");
  const checkOnly = flag("check");

  const order = parseStayIds(await readFile(staysFile, "utf8"));
  if (order.length === 0) throw new Error("no stay ids found in stays.js");

  // Add snapshotted stays that stays.js does not list yet.
  const seen = new Set(order);
  for (const id of await discoverCacheIds(cacheDir)) {
    if (!seen.has(id)) {
      seen.add(id);
      order.push(id);
    }
  }

  // Keep the order already published, then append newcomers, so extending the
  // manifest never rewrites the bytes of entries that did not change.
  const previousOrder = await readManifestOrder(outFile);
  if (previousOrder.length) {
    const reordered = previousOrder.filter((id) => seen.has(id));
    for (const id of order) if (!reordered.includes(id)) reordered.push(id);
    order.splice(0, order.length, ...reordered);
  }

  const snapshots = {};
  const errors = [];
  const notes = [];

  for (const id of order) {
    const candidates = [
      path.join(cacheDir, `${id}${fromHtml ? ".html" : ".txt"}`),
      path.join(cacheDir, `${id}${fromHtml ? ".txt" : ".html"}`),
    ];
    const file = candidates.find((f) => existsSync(f));

    let snap;
    if (file) {
      const raw = await readFile(file, "utf8");
      const parsed = file.endsWith(".html") || fromHtml
        ? parsePageSnapshot(raw, path.basename(file))
        : parseKeyValueSnapshot(raw, path.basename(file));
      snap = parsed.snap;
      errors.push(...parsed.problems.map((p) => `${id}: ${p}`));
    } else if (flag("fetch")) {
      const fetched = await fetchPaginated(id);
      if (!fetched.ok) {
        errors.push(`${id}: live fetch returned HTTP ${fetched.status} (no snapshot on disk)`);
        await sleep(3000);
        continue;
      }
      snap = parsePageSnapshot(fetched.body, `live ${id}`).snap;
      snap.checkedAt = new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
      snap.sourceUrl = fetched.url;
      await sleep(3000);
    } else {
      errors.push(`${id}: no snapshot at ${path.relative(ROOT, candidates[0])} (run with --fetch, or save one)`);
      continue;
    }

    snap.sourceUrl ||= `${ORIGIN}/positions/${id}/reviews`;
    snap.sourceLabel ||= "Worldpackers volunteer reviews";

    const result = validate(id, snap, path.basename(file || `live-${id}`));
    errors.push(...result.errors);
    notes.push(...result.notes);
    snapshots[id] = snap;
  }

  for (const e of errors) console.error(`error  ${e}`);
  for (const n of notes) console.log(`note   ${n}`);

  const built = Object.keys(snapshots).length;
  const withText = Object.values(snapshots).filter((s) => s.reviews.length > 0).length;
  const withDimensions = Object.values(snapshots).filter((s) => s.dimensions.length > 0).length;
  const withThemes = Object.values(snapshots).filter((s) => s.themes.length > 0).length;
  const reviewQuotes = Object.values(snapshots).reduce((sum, s) => sum + s.reviews.length, 0);

  console.log(
    `\n${built}/${order.length} stays · ${withText} with review text · ${withDimensions} with rating breakdown · ` +
    `${withThemes} with transform highlights · ${reviewQuotes} quoted reviews`
  );

  if (errors.length) {
    console.error(`\n${errors.length} validation error(s); nothing written.`);
    process.exitCode = 1;
    return;
  }

  if (checkOnly) {
    console.log("check passed; output unchanged.");
    return;
  }

  await mkdir(path.dirname(outFile), { recursive: true });
  await writeFile(outFile, renderFile(order, snapshots), "utf8");
  console.log(`wrote ${path.relative(ROOT, outFile)}`);
}

/* ------------------------------------------------------------------ *
 * Self-test: the parser must degrade safely on unknown markup
 * ------------------------------------------------------------------ */

async function selftest() {
  const html = `
    <html><head><style>.x{color:red}</style><script>var fake = "5 stars";</script></head>
    <body>
      <!-- cached fragment: 2 reviews -->
      <h2>2 Reviews</h2>
      <p>4.5</p>
      <h4>Host &amp; Team</h4><p>4.5</p>
      <h4>Hours &amp; Tasks</h4><p>5.0</p>
      <h4>Eco Village</h4><p>4.0</p>
      <div class="unknown-widget"><span data-x="1">unknown furniture</span></div>
      <h4>How this experience will transform you</h4>
      <ul><li>7 Get in touch with nature</li><li>3 Meeting locals</li></ul>
      <h4>This host contributes to Sustainable Development Goals</h4>
      <ul><li>4 15. Life on land</li></ul>
      <section>
        <h5>About the experience in: Somewhere, Italy</h5>
        <p>Portugal</p><p>5</p>
        <p>A short but real review that came from the public page.</p>
        <p>3 months ago</p>
      </section>
      <section>
        <h5>About the experience in: Somewhere, Italy</h5>
        <p>Chile</p><p>2</p>
        <p>Second review, less happy, still kept.</p>
        <p>about 1 year ago</p>
      </section>
    </body></html>`;

  const { snap, problems } = parsePageSnapshot(html, "selftest.html");
  const assert = (ok, msg) => { if (!ok) throw new Error(`selftest failed: ${msg}`); };

  assert(problems.length === 0, `unexpected problems: ${problems.join(", ")}`);
  assert(snap.reviewCount === 2, `reviewCount ${snap.reviewCount}`);
  assert(snap.rating === 4.5, `rating ${snap.rating}`);
  assert(snap.dimensions.length === 3, `dimensions ${snap.dimensions.length}`);
  assert(snap.dimensions[2].label === "Eco Village" && snap.dimensions[2].rating === 4, "third dimension keeps its own name");
  assert(snap.themes.length === 2 && snap.themes[0].count === 7, "themes");
  assert(snap.themes.every((t) => !/Life on land/.test(t.label)), "SDG list must not leak into themes");
  assert(snap.reviews.length === 2, `reviews ${snap.reviews.length}`);
  assert(snap.reviews[1].rating === 2, "critical rating preserved");
  assert(!/unknown furniture/.test(JSON.stringify(snap)), "unknown markup leaked into output");
  assert(!/5 stars/.test(JSON.stringify(snap)), "script contents leaked into output");
  assert(makeExcerpt("x".repeat(500)).length <= 300, "excerpt limit");
  assert(makeExcerpt("short").endsWith("short"), "short excerpt unchanged");
  assert(relativeAgeDays("about 1 year ago") === 365, "relative date parsing");

  console.log("selftest passed");
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
