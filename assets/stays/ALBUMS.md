# Stay album photos

Snapshot date: 2026-12-07 (UTC). Scope: the 29 ids already in `stays.js`, in
their existing order, followed by the 8 approved European additions
`59787 96876 76874 71093 30209 97078 103325 103129`.

Output: `stay-albums.js` plus `assets/stays/albums/<id>/`. The existing 640/320
covers in `stay-photos.js` and `assets/stays/*.webp` are separate and were not
changed.

## What was read

For each id, the public listing page `https://www.worldpackers.com/positions/<id>`
was read logged out. The page's own `photo_mosaic` section enumerates every
gallery image and its position (`n / total`); those are the entries kept here.
The cover (`n = 1`) is included in the album as well, even though a separate
cover already exists.

The `/details` page exposes only the cover; the full gallery is the `photo_mosaic`
on the position page `/positions/<id>`, which is the page read and recorded as
`sourceUrl`. The details URL is not used as the gallery source because it does not
contain the gallery.

The listing page answers plain `curl` with a Cloudflare managed challenge
(`HTTP 403`, "Just a moment..."). The challenge was not solved or worked
around. The page was read with the agent's ordinary page reader, the same
method used for the review snapshots. No login, cookie jar, proxy, private
endpoint, guessed filename or challenge token was used. Image files on
`d34ad2g4hirisc.cloudfront.net` are public and were downloaded directly.

## What is stored

Per stay, `assets/stays/albums/<id>/source.json` records:

- the public listing URL and `checkedAt`;
- the licence note ("Worldpackers / host listing; no reuse license stated");
- one entry per retained photo: carousel position, permanent CDN source URL,
  local source filename, source pixel dimensions, SHA-256, final width/height,
  desktop and thumb filenames, descriptive alt, and duplicate marker.

Each retained photo has a desktop WebP and a 480px WebP. They are re-encoded
from the CDN's `main` rendition, which is **1024×720** for every listing photo
here. No image is upscaled; the desktop files therefore stay at 1024×720
(`40634` is the one exception: its cover original is 2880×2160 with EXIF
orientation, and it is stored at 1200×1600). Quality is WebP 82 for desktop and
78 for thumbnails, metadata stripped.

The manifest shape is the requested classic-script global:

```js
const stayAlbums = {
  "70538": {
    sourceUrl: "https://www.worldpackers.com/positions/70538",
    checkedAt: "2026-12-07T...",
    images: [{ src, srcSet, width, height, alt }, ...]
  },
  ...
};
```

Keys are emitted in the source in the original-29-then-8 order. JavaScript
enumerates integer-like keys in ascending numeric order at runtime, so use the
id, not `Object.keys()` position, when rendering.

## Counts per stay

| id | photos | id | photos |
| --- | ---: | --- | ---: |
| 70538 | 19 | 101085 | 11 |
| 106008 | 47 | 64818 | 28 |
| 108519 | 20 | 68369 | 28 |
| 91324 | 8 | 63575 | 13 |
| 63350 | 21 | 76948 | 12 |
| 78535 | 25 | 86457 | 12 |
| 93343 | 13 | 98375 | 50 |
| 117392 | 8 | 90521 | 10 |
| 40634 | 1 | 44793 | 106 |
| 58290 | 28 | 105987 | 11 |
| 103647 | 16 | 91411 | 31 |
| 75048 | 13 | 73644 | 24 |
| 100916 | 26 | 89187 | 8 |
| 109690 | 14 | 71397 | 16 |
| 108862 | 28 | 59787 | 12 |
| 96876 | 37 | 76874 | 10 |
| 71093 | 16 | 30209 | 28 |
| 97078 | 10 | 103325 | 39 |
| 103129 | 9 | | |

Total: **37 ids, 808 retained photos**. The public mosaics listed 814
positions; six were exact content duplicates inside their own album and were
removed (not counted above):

| id | removed position | duplicate of |
| --- | ---: | ---: |
| 63350 | 21 | 14 |
| 93343 | 5 | 4 |
| 100916 | 27 | 24 |
| 108862 | 28 | 4 |
| 108862 | 29 | 22 |
| 108862 | 30 | 13 |

No duplicate content was found across different stays. No listed position was
silently dropped; every non-duplicate position has a local pair.

## Verification

- Every desktop and thumb WebP decodes (`dwebp`) and matches the width/height
  recorded in its sidecar (`webpinfo`).
- Every `src`, `srcSet` candidate and sidecar file exists.
- No local image is wider or taller than its recorded source.
- Every album has at least one image; there are no empty ids and no placeholders.
- Every alt was written after viewing a numbered contact sheet of that stay's
  retained photos, in manifest order. The alt describes what is visible, not a
  guess at host tasks. People are described by activity and clothing, not named.

## Exceptions and honest limitations

- **40634 (Palmer, Alaska)** — the public listing page is replaced by a U.S.
  visa acknowledgement modal, so its photo mosaic could not be read without
  accepting that gate. The public details page exposes only the cover. The album
  contains that one verified cover photo and says so in its sidecar; it is not
  claimed to be the full gallery.
- **71397, photo 1** — the cover is a generic gardening illustration, not a
  photograph of the property. Its alt says this explicitly. The other 15 photos
  are real photos of Kastoria, the house and garden.
- **Resolution** — the CDN `main` rendition is 1024×720. Originals exist but
  were not retained in bulk; the desktop files are therefore 1024 wide, not
  1600. This is below the 1600 ceiling and involves no upscaling.
- **Ordering** — duplicate removal leaves gaps only in the `index` values inside
  `source.json`; the manifest array itself is contiguous and in carousel order.

## Disk and data

- `stay-albums.js`: about 273 KB of JavaScript.
- `assets/stays/albums/`: **133 MB** across 1,616 WebP files and 37 sidecars
  (about 3.5 MB per stay on average; largest is 44793 at 15 MB).
- Source renditions were downloaded to a temporary cache and deleted after
  conversion, so no multi-gigabyte original JPEG set is committed.

## Rebuild

```sh
node scripts/build-stay-albums.mjs          # read sidecars -> stay-albums.js
node scripts/build-stay-albums.mjs --check  # validate + compare, write nothing
```

The builder validates id coverage, listing URLs, ISO dates, non-empty albums,
descriptive alts, file presence, dimensions, and within-album duplicate hashes.
It never fetches at build time, so a rebuild is deterministic and can be audited
offline. To add or refresh a stay, capture its public listing page, update that
stay's `source.json` and image pairs, then rebuild.
