# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

The trip organizer and a few friends planning a summer 2027 trip to Europe.

## Product Purpose

Make the main site the group's Worldpackers planning tool: browse, filter, compare, and source-verify stays, inspect room and practical details, then manage a shortlist. Atlas and Postcards keep separate General travel sections; the main site has none. Keep it direct and personal.

## Capabilities and Constraints

- The main root is Worldpackers-only: browse, filter, compare, and source-verify stays, and manage the shared shortlist.
- The list has 29 listings: 27 in Europe across 14 countries, plus two outside Europe. The original 18 are preserved, with 11 researched additions.
- All 29 listings have an id, source/link, filter profile, and local photograph. Listings are a checked snapshot, not a promise of availability or current booking terms.
- Filtering is core to the root: search, country, a five-condition Trip essentials preset, optional advanced stay filters, and sort. The advanced panel is closed by default and summarises active filters in place. Filters can expand beyond the current controls.
- Search and filters operate on visible stay facts and human profile facts. Metadata keys and null/schema terms are not search material, and unconfirmed amenity words do not leak back through notes.
- Profiles distinguish unknown from false: null means unconfirmed, while false means a known no. Include-unconfirmed filters may admit null but never false. Has cautions uses genuine caution arrays only.
- Comparison normalises minimum to whole days and host fees to Euro weekly amounts while the stay insight preserves the original listed minimum and fee.
- Reviews are labelled by source. Aggregated external review counts are not presented as Worldpackers volunteer scores.
- The shortlist is saved on the device. A `?shortlist=` link shares a readable copy without overwriting the recipient's saved list until their first edit; there is no server, account, or live collaboration.
- General travel is not on the root. Atlas and Postcards keep their own separate General travel sections and use the same Worldpackers list.
- Any newly added Worldpackers stay must be research-verified with cited sources before it appears.
- The site is static and can be published on GitHub Pages later.
- Dates, bookings, availability, and the final route are open decisions.

## Evidence on Hand

The Worldpackers list is in `stays.js`. The sourced stay profiles and evidence are in `stay-filters.js`. Local photographs and alt text are in `stay-photos.js`. Postcards uses host and review snapshots in `stay-details.js`. Atlas draws General travel ideas from `trip.js`; Postcards uses its own marked-up travel cards and credited photographs.
