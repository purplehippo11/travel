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
- Filtering is core to the root: search, country, Trip essentials, advanced stay filters, and sort. Filters can expand beyond the current controls.
- Profiles distinguish unknown from false: null means unconfirmed, while false means a known no. Include-unconfirmed filters may admit null but never false.
- Reviews are labelled by source. Aggregated external review counts are not presented as Worldpackers volunteer scores.
- General travel is not on the root. Atlas and Postcards keep their own separate General travel sections and use the same Worldpackers list.
- Any newly added Worldpackers stay must be research-verified with cited sources before it appears.
- The site is static and can be published on GitHub Pages later.
- Dates, bookings, availability, and the final route are open decisions.

## Evidence on Hand

The Worldpackers list is in `stays.js`. The sourced stay profiles and evidence are in `stay-filters.js`. Local photographs and alt text are in `stay-photos.js`. Postcards uses host and review snapshots in `stay-details.js`. Atlas draws General travel ideas from `trip.js`; Postcards uses its own marked-up travel cards and credited photographs.
