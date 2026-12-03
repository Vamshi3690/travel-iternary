# Decisions

- **Brand:** Keep the placeholder name in `src/lib/brand.ts` as the single `BRAND` constant.
- **Framework:** Use the requested Next.js App Router, React, and strict TypeScript stack.
- **Database choice deferred to M1:** Validate the requested PGlite and Drizzle combination before adding migrations.
- **M0 sample:** Render a compact Hyderabad guide preview to establish the reference visual language. Every timing and price is explicitly unverified; interactive data flows arrive in their milestones.
- **Hyderabad source data:** Import all 53 unique POIs and seven routing-cluster notes from the user-provided workbook into `src/data/hyderabad.json`. Preserve workbook-provided wording and metadata. Treat every listing as unverified; no coordinates, ticket prices, or external verification sources were supplied.
- **Guide behavior:** Search covers names, descriptions, category, neighborhood, route cluster, best-time text and tags. Category filtering and alphabetical ordering operate on the imported dataset. Distance and ticket price are not fabricated when absent from the source.
- **Navigation and saves:** Use a project-native sidebar rather than adding the supplied admin UI library. The sidebar filters by the workbook's categories and 16 routing clusters. Saved place IDs persist in browser local storage, supporting anonymous use without an account.
- **Itinerary workspace:** Keep the trip plan on-device. Users choose 1–7 days and a start date, add or remove stops, drag or keyboard-reorder them, group a day by routing cluster, and print. Warn about workbook-listed closure-day conflicts and reserve a day for the three full-day excursions named in the design brief.
- **Map honesty:** Workbook records have no coordinates or photos. Show itinerary-order markers and OpenStreetMap place-search links; never imply that schematic markers are geographic pins or invent transit times/distances or photos.
- **CI:** Run lint, typecheck, license validation, and production build on Node 20.
