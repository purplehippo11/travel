#!/usr/bin/env node
// Build stay-albums.js from the per-stay album sidecars in assets/stays/albums/.
//
// The sidecars hold the provenance (public listing URL, permanent Worldpackers
// CDN source URL, source dimensions, SHA-256, download date) and the captions.
// This script never fetches anything, so rebuilding is deterministic and can be
// audited offline:  node scripts/build-stay-albums.mjs [--check]
//
// The photo list itself was ingested from each public /positions/<id> page's
// photo mosaic. The page HTML is behind a Cloudflare gate for plain curl; the
// public page was read with the agent's ordinary page reader (same method as
// the review snapshots). No login, cookie jar, proxy, challenge solving or
// private endpoint was used. The CDN image files themselves are public.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ALBUM_DIR = path.join(ROOT, 'assets', 'stays', 'albums');
const OUT = path.join(ROOT, 'stay-albums.js');

// Original 29 in stays.js order, then the 8 approved additions.
const ORDER = [
  '70538', '101085', '106008', '64818', '108519', '68369', '91324', '63575',
  '63350', '76948', '78535', '86457', '93343', '98375', '117392', '90521',
  '40634', '44793', '58290', '105987', '103647', '91411', '75048', '73644',
  '100916', '89187', '109690', '71397', '108862',
  '59787', '96876', '76874', '71093', '30209', '97078', '103325', '103129',
];

const check = process.argv.includes('--check');
const errors = [];
const failures = (id, msg) => errors.push(`${id}: ${msg}`);

if (ORDER.length !== 37 || new Set(ORDER).size !== 37) {
  errors.push('ORDER must contain 37 unique ids');
}

const present = fs.readdirSync(ALBUM_DIR).filter((d) =>
  fs.statSync(path.join(ALBUM_DIR, d)).isDirectory(),
);
for (const id of ORDER) if (!present.includes(id)) failures(id, 'missing album directory');
for (const id of present) if (!ORDER.includes(id)) failures(id, 'album directory not in ORDER');

const manifest = {};
for (const id of ORDER) {
  const dir = path.join(ALBUM_DIR, id);
  const sidecarPath = path.join(dir, 'source.json');
  if (!fs.existsSync(sidecarPath)) { failures(id, 'missing source.json'); continue; }

  let source;
  try { source = JSON.parse(fs.readFileSync(sidecarPath, 'utf8')); }
  catch (e) { failures(id, `source.json is not valid JSON: ${e.message}`); continue; }

  if (source.id !== id) failures(id, 'source.id does not match directory');
  if (source.sourceUrl !== `https://www.worldpackers.com/positions/${id}`) {
    failures(id, 'sourceUrl is not the public listing URL');
  }
  if (typeof source.checkedAt !== 'string' || !/^\d{4}-\d{2}-\d{2}T/.test(source.checkedAt)) {
    failures(id, 'checkedAt is not an ISO timestamp');
  }
  if (!Array.isArray(source.images) || source.images.length === 0) {
    failures(id, 'album has no images (empty albums must not ship)');
    continue;
  }

  const hashes = new Set();
  const images = [];
  for (const [i, im] of source.images.entries()) {
    const label = `image ${i + 1}`;
    if (im.duplicateOf != null) failures(id, `${label} is a duplicate and must not be in images[]`);
    if (typeof im.alt !== 'string' || im.alt.trim().length < 12) failures(id, `${label} has no descriptive alt`);
    if (!(im.width > 0 && im.height > 0)) failures(id, `${label} has invalid dimensions`);
    if (im.sha256 && hashes.has(im.sha256)) failures(id, `${label} repeats a SHA-256 in this album`);
    if (im.sha256) hashes.add(im.sha256);

    const desktopPath = path.join(dir, im.desktop || '');
    const thumbPath = im.thumb ? path.join(dir, im.thumb) : null;
    if (!im.desktop || !fs.existsSync(desktopPath)) failures(id, `${label} desktop file missing`);
    if (thumbPath && !fs.existsSync(thumbPath)) failures(id, `${label} thumb file missing`);
    if (!thumbPath && !(im.width <= 480)) failures(id, `${label} has no 480 thumb but is wider than 480`);

    const desktop = `./assets/stays/albums/${id}/${im.desktop}`;
    const thumb = thumbPath ? `./assets/stays/albums/${id}/${im.thumb}` : null;
    const srcSet = thumb
      ? `${thumb} 480w, ${desktop} ${im.width}w`
      : `${desktop} ${im.width}w`;
    images.push({ src: desktop, srcSet, width: im.width, height: im.height, alt: im.alt.trim() });
  }

  manifest[id] = { sourceUrl: source.sourceUrl, checkedAt: source.checkedAt, images };
}

if (errors.length) {
  console.error(`stay-albums: ${errors.length} validation error(s)`);
  for (const e of errors) console.error('  - ' + e);
  process.exit(1);
}

const generated = new Date(Math.max(...Object.values(manifest).map((a) => Date.parse(a.checkedAt)))).toISOString().slice(0, 10);
const header = `// Local Worldpackers listing albums. Classic script; exposes a global manifest.
// One array per stay id, in the same order as stays.js plus the 8 approved additions.
// Every entry is a public listing-mosaic photo, downloaded from Worldpackers' CDN,
// re-encoded to WebP (desktop max 1600px, 480px thumb; never upscaled) and deduped
// by content within its stay. Source photos: Worldpackers host listings; no reuse
// license was stated on any listing. Generated ${generated}
// from assets/stays/albums/<id>/source.json by scripts/build-stay-albums.mjs.
// The existing 640/320 covers in stay-photos.js remain separate and untouched.

`;
let body = 'const stayAlbums = {\n';
ORDER.forEach((id, i) => {
  const value = JSON.stringify(manifest[id], null, 2).replace(/\n/g, '\n  ');
  body += `  ${JSON.stringify(id)}: ${value}${i === ORDER.length - 1 ? '' : ','}\n`;
});
body += '};\n';

if (check) {
  if (fs.existsSync(OUT) && fs.readFileSync(OUT, 'utf8') === header + body) {
    console.log(`stay-albums: OK (${ORDER.length} stays, ${Object.values(manifest).reduce((n, a) => n + a.images.length, 0)} images)`);
  } else {
    console.error('stay-albums: out of date; run node scripts/build-stay-albums.mjs');
    process.exit(1);
  }
} else {
  fs.writeFileSync(OUT, header + body);
  const total = Object.values(manifest).reduce((n, a) => n + a.images.length, 0);
  console.log(`stay-albums: wrote ${ORDER.length} stays, ${total} images -> ${path.relative(ROOT, OUT)}`);
}
