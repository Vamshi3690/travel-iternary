# Changelog

## 0.3.0 — M2
- City/area guide page in the reference design at `/[country]/[state]/[city]`:
  - Header: square monogram tile (brand brown), city name, mono sublabel ("EXPLORER / 01"), round search icon button
  - Hero: mono eyebrow with red line, large serif H1 with red italic city name, muted subtitle
  - Shortlist section: mono label, serif H2, Domestic/International segmented price toggle, search field, horizontally scrolling category chip row with snap + edge fade + keyboard access, "Curated order" sort dropdown
  - Result line: count, verification status (green ≤90 days, amber after), source link
  - Place cards: category label with icon + arrow-up-right button, serif title, hook, computed open/closed status dot (local timezone), meta row (duration, distance, ticket price), "from ₹X" + Costs expander by visitor type, "Confirm current price" when unverified
  - "Note from the guide" callout card
  - Fixes: italic accent word spacing, scrollable chip row with snap/edge-fade/keyboard, origin-labelled distance, structured cost expander, computed status, verification date format, aria-labels everywhere
- i18n scaffolding with next-intl: en + hi full UI, zh/ko/ja/es/fr navigation + key labels, RTL-ready
- Date/status utilities: computeStatus() evaluates open/closed from structured hours + closed days in place's timezone (handles split hours), formatVerification() with green/amber freshness, formatDistance() with "You're here" under 100 m
- Memory repository for development (avoids PGlite file-system path issues under Next.js/Node 26); same PlaceRepository interface as PGlite/Postgres
- Seed data: structured weekly hours for 12 reference Hyderabad places, verifications for Charminar (fresh) and Golconda Fort (stale), illustrative costs
- next-intl added as dependency (MIT); license checker updated for dual "Apache-2.0 AND MIT" licenses

## 0.2.0 — M1
- Database layer: full Drizzle ORM data model (§5 of AGENTS.md) — places hierarchy, spots, costs, verifications, translations, reviews, photos, summaries, restaurants, menu items, stays, offers, reminders, saved, trips, trip items, users, reports, audit log.
- Idempotent SQL migrations in src/server/db/migrations/, tracked in schema_migrations; idempotent seed script (19 places, 58 spots: the 53 Hyderabad workbook listings plus Kyoto, Marrakech and Machu Picchu — every price, hour and distance is unverified).
- Local dev uses embedded PGlite (no database install); production uses PostgreSQL 16 via DATABASE_URL. Same repository/query code for both; PGlite is reached through a small pg-compatible client adapter (pg's wire-protocol type parser is incompatible with PGlite, and Drizzle's rowMode: "array" is forced so result rows map correctly).
- Repository layer: list/get/search/hierarchy/nearby; distance queries use a bounding-box prefilter in SQL plus haversine in JavaScript behind the repository, so PostGIS can replace it later.
- API routes: GET /api/health, /api/places, /api/places/[slug], /api/search, OpenAPI document at /api/docs.
- Tests: Vitest repository tests against a real (temp-dir) PGlite instance and API route tests — 13 tests, all passing.
- Scripts: db:seed, db:generate (drizzle-kit against a scratch Postgres via DATABASE_URL), test.

## 0.1.0 — M0
- Created the responsive Wayfound Guides shell with mobile-first visual tokens and a Hyderabad sample guide.
- Added self-hosted OFL fonts, system-aware theme toggle, lint/typecheck/license scripts, and CI workflow.
- Clearly labelled seeded guide details as sample and unverified.
- Imported 53 Hyderabad place listings and 16 route-cluster suggestions from the supplied workbook, retaining source IDs and labels.
- Replaced the fixed six-card preview with searchable place records, category filters, alphabetical sorting, and empty-search feedback.
- Added a responsive travel guide sidebar for category and area browsing, plus browser-local saved places.
- Added a local itinerary workspace with dated day tabs, place assignment, drag and keyboard reordering, cluster grouping, closure and full-day guards, print action, and an honest OpenStreetMap search panel.
- Applied the itinerary palette, semantic category colors, compact timeline styling, and responsive mobile layout from the supplied design brief.
