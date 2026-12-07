# Europe · Summer 2027

A static travel site with three views. The root is a Worldpackers-only planning desk; Atlas and Postcards keep the trip’s General travel sections.

Open the pages over HTTP or GitHub Pages rather than double-clicking the files. The desk and Postcards load Motion as a JavaScript module, and browsers block that module on `file://` addresses. The GitHub Pages route avoids that.

| Version | Open this file | Link after publishing |
| --- | --- | --- |
| Trip desk | [index.html](index.html) | Your Pages address |
| Atlas | [atlas/index.html](atlas/index.html) | Your Pages address with `atlas/` at the end |
| Postcards | [postcards/index.html](postcards/index.html) | Your Pages address with `postcards/` at the end |

All three use the Worldpackers list in `stays.js`: 29 listings total, 27 in Europe across 14 countries and two outside Europe. The original 18 are preserved, with 11 researched additions. The root browses the 27 European stays and keeps the two outside listings in a separate disclosure. Atlas and Postcards show the same list and keep their own General travel sections.

The listing and profile data are a checked snapshot from December 6, 2026, not a live availability or booking service. Confirm dates, terms, and availability with the host.

## The Trip desk

The root is the **Hostel Wall** design, now one wide Worldpackers work area. The General travel aside has been removed.

- **Photographs:** all 29 listings have one local cover photo each — not the host’s full gallery album. `stay-photos.js` maps each id to a 640 px WebP (or the native width when narrower) and a 320 px WebP (or half the native width when that is narrower), with intrinsic width, height, and descriptive alt text. Stay photos load lazily with async decoding. Missing photos hide their frame without breaking the row.
- **Profiles and filters:** `stay-filters.js` records meals, days off, Wi-Fi, bikes, room type, work hours, stay length, rating, review count, host fee, cautions, evidence, and a source URL for every listing. `null` means unconfirmed, not false. Search covers visible stay facts and human profile facts; metadata keys and null/schema terms are not searchable, and amenity words are stripped from a note when the profile does not confirm that amenity.
- **Trip essentials:** the five-condition preset applies pairs/groups, three meals every day, two or more days off, confirmed basic-or-fast Wi-Fi, and a 4+ rating. With the current profiles it returns 18 of the 27 European stays. The pressed state is derived from those values, so changing sort does not turn it off.
- **More filters:** closed by default at every viewport. It adds private room, bikes, Has cautions, include unconfirmed details, Wi-Fi level, minimum rating, and sort. Sort options are original order, highest rated, most reviews, and shortest minimum; unknown values go last and ties keep original order. The summary shows an active count or `N results · M filters` plus named chips. Has cautions uses only genuine caution arrays. Clear filters resets every filter, sort, search, country, and Shortlist state and closes the disclosure.
- **Comparison:** the six desktop columns are Stay, Minimum, Group, Reviews, Host fee, and Shortlist. Table Minimum is a whole-day label from the profile; the insight keeps the original listed minimum. Table Host fee is normalized to € per week (daily × 7 or the listed weekly amount); the insight keeps the original listed fee. Desktop headers are 0.75rem, and the header row is sticky only above 640px. On phones the row becomes a two-track layout: Group and Host fee stay in Minimum as inline terms, the review summary appears through `.review-terms`, and the head is a non-sticky flex row that still carries Minimum terms.
- **Reviews:** the Reviews column links to the Worldpackers review page and shows rating and count. An aggregated external review pool is labelled “External reviews, not Worldpackers”. It is not presented as a Worldpackers volunteer score.
- **Stay insight:** each row has a native “Room, meals & notes” disclosure with a neutral “N cautions” count built only from caution arrays, a fact list, the original listed minimum and fee, Notes & clarifications, cautions, flags, evidence from the listing, the checked date, and a **Source & current terms** link. For example, 105987’s note says the private-room-versus-dorm assignment still needs confirmation.
- **Photo carousel:** click any listing photo to open all 29 covers in source order, regardless of the current filters. Use the native Previous/Next buttons, the thumbnail strip, the left/right arrows, Home/End, a touch or pen swipe, or Escape to close. The header carries the stay title, place, and a real “N of 29” counter; Source & current terms and Close stay in the footer. The thumbnail strip is one roving tab stop with `aria-current`; an end arrow stays focusable but uses `aria-disabled` and ignores activation. The visually hidden status is a real polite `role="status"`. The full record `src`/`srcset` and alt are retained; the stage is auto-height with `min-height: clamp(8rem, 24dvh, 11rem)`, while `--stage-h: clamp(14rem, 52dvh, 32rem)` only caps the print width. The print is capped to the record’s true pixel width, so a 243 px cover is not upscaled and the border hugs the photo. The middle photo area scrolls on short landscape screens. `photo-gallery.js` is the ES module imported by `desk-motion.js`; if it is blocked, `app.js` still opens the selected cover in the native dialog. If `showModal` is unavailable, the photo link opens the Worldpackers listing.
- **Motion:** filtering and sorting use a small FLIP on changed `.name-cell` rows, keyed by row `data-stayId`: 210 ms, a 160 px shift cap, a 75%-viewport skip, at most 24 moved and 6 entering cells. Search renders stay still. Opening the carousel moves the actual print without a clone; adjacent slides move from ±14 px over 220 ms while non-adjacent slides fade over 180 ms, and the selected-thumb marker uses a 0.3 s spring with zero bounce. The results count gets a 180 ms, 2 px settle only on flagged non-search renders. Save buttons press to 0.98 over 90 ms and release on a 0.22 s spring; Notes & clarifications unfolds over 200 ms and closes instantly. The carousel caches at most six decoded covers and preloads only adjacent covers. On a fine pointer above 640 px, saving draws the red thread to the tally; coarse pointers and widths at or below 640 px get only a tally pulse. Outside Europe fades in and the share panel settles. Reduced motion makes every state change immediate; there is no autoplay or repeated photo clip.
- **Shortlist and group sharing:** saved listings stay on this device under the existing `the-long-way-shortlist` key. **Share → Copy shortlist** copies “Saved on this device · Copy for the group”, the listing links, and a published share link when available. A `?shortlist=` link is validated against known ids, de-duplicated, and bounded; a received link shows a polite banner and does not overwrite local storage until the recipient makes a first save. That first save intentionally switches to their own list. Cross-tab storage updates preserve the focused save control where possible. Storage failure is announced visibly and the next success hides the notice. Local pages show a publishing placeholder. Atlas and Postcards are linked as internal views. There is no server, account, or live-collaboration claim.
- **JavaScript:** the stay list is rendered by JavaScript; the `noscript` message explains that. If the Motion module fails, browsing, filtering, and the shortlist still work and the native dialog opens the selected cover without the carousel enhancements. If the native photo dialog is unavailable, photo links fall back to the host listing. Modified clicks (Command/Ctrl/Shift/Alt or a non-left click) keep the ordinary listing link.
- **Routing and labels:** the skip link goes to the stay comparison. Worldpackers, source, review, and maps links open in a new tab and carry a new-tab label. Atlas and Postcards links from Share are internal.
- **Cache busting:** the root’s local CSS and JS links carry `?v=20261207`, so browsers and GitHub Pages fetch the current files instead of a stale cached copy. Bump that value when shipping asset changes.

## Photo sources and provenance

Every local photo has a JSON sidecar (for example `assets/stays/70538-640.webp.json` or `assets/arezzo.webp.json`) that records its origin. `assets/stays/README.md` is the detailed source table for the stay photos, including listing and image links, alt text, rotation, native-size limits, and rights notes.

### Stay photos — 29 Worldpackers listings

- Files: `{id}-640.webp` and `{id}-320.webp`, each with a `.json` sidecar, in `assets/stays/`.
- Origin: the cover photo shown on each Worldpackers host listing. The original 18 and the 11 researched additions each have one local cover and a source/profile link; these are not copies of the hosts’ full albums.
- Rights: no reuse license is stated on any listing. Each sidecar records attribution as Worldpackers / host listing. These are host listing photos, not stock photos, and this repository does not grant permission to reuse them. Read the rights note in each sidecar before republishing.
- Caveats worth keeping: 71397’s image is a generic Worldpackers gardening graphic, not a photo of the property; 86457’s image is not identified as the farm itself; 40634’s image came from the same position-ID reviews page and the listing has a visa gate; several files use native widths below 640 px and are not upscaled.

### Atlas and Postcards travel imagery

- **Atlas** keeps General travel as a text destination list; it does not load destination photos.
- **Postcards** keeps its own three credited travel photographs:
  - [Arezzo landscape by Jacopo Marcovaldi](https://commons.wikimedia.org/wiki/File:Arezzo_landscape_(33265945043).jpg) · [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)
  - [Etne, Norway by Jack globetrotter](https://commons.wikimedia.org/wiki/File:Etne,_Norway_-_panoramio.jpg) · [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)
  - [The harbour by Jens Cederskjold](https://commons.wikimedia.org/wiki/File:The_harbour_-_panoramio_-_Jens_Cederskjold.jpg) · [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)

The older root travel images for Cinque Terre, Copenhagen, and Bergen remain archived under `assets/` but are no longer loaded by the Worldpackers-only root. Their source sidecars remain the provenance record.

## No build step at runtime

Everything the browser needs is already in this folder, including the prebuilt Motion bundle at `assets/vendor/motion-15.0.1.js`. There is no CDN dependency and no runtime build. You only need Node and npm to regenerate the Motion bundle:

```sh
npm install
npm run vendor:motion
```

That is the only build in the project, and you only run it if you change the Motion version or `scripts/motion-entry.js`. The two dependencies (`motion` and `esbuild`) are development-only: the site never loads them. `node_modules/` is listed in `.gitignore` and must not be uploaded. See `assets/vendor/README.md` for the pinned versions, exact command, and checksum.

## Publish on GitHub Pages

1. Create a public GitHub repository when you are ready.
2. Upload these files to the top level: `index.html`, `base.css`, `style.css`, `app.js`, `desk-motion.js`, `photo-gallery.js`, `stay-filters.js`, `stay-photos.js`, `stays.js`, `stay-details.js`, `trip.js`, `postcards-motion.js`, and `.nojekyll`.
3. Upload the `atlas`, `postcards`, and `assets` folders in full. The 29 stay photos and their sidecars, Postcards travel images, fonts, map, and Motion bundle all live under `assets/`; a partial upload will leave gaps. Do not upload `node_modules`.
4. Open **Settings → Pages**. Under **Build and deployment**, choose **Deploy from a branch**, then **main** and **/ (root)**. Save and wait for the site link.
5. Open the published link rather than the local file, then use **Share → Copy link** to share the version you want.

[GitHub’s publishing guide](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site#configuring-a-publishing-source-for-a-repository)

The root does not load `stay-details.js`; Postcards uses it for the longer host/review snapshots. It is still part of the deployment because Postcards needs it.
