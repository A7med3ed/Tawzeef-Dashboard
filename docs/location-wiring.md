# Admin country and governorate wiring — 2026-10-19

The admin UI now uses the same database-backed public location snapshot as the
customer frontend: `GET /references/locations?catalog=administrative-v2`.
The current backend catalog contains 22 Arab countries and 355 governorates or
equivalent administrative regions. There is no frontend country/city dataset.

## Covered surfaces

- Shared country selectors delegate to the bounded location catalog, not a
  separate country-option paging source. Other reference types keep their existing
  public paginated API and permission boundaries.
- Organization profile editor: country-scoped governorate/region picker replaces
  free-text new-city entry. Changing country clears only its region. Loading,
  saving unrelated fields, or a catalog failure does not replace saved legacy text.
- Jobs: country plus governorate/region filters. URL restore, Apply, page reset,
  query identity and backend `country_id`/`city` parameters are wired together.
  Existing legacy city query strings remain intact until explicitly changed/cleared.
- Active filter chips show country names; removing country also removes its
  dependent region and resets the page. Removing region alone keeps country.
- Location displays include country context in job/user/organization detail,
  candidate profile, experience and education views. Known bilingual names resolve
  to the admin's English display; unknown/legacy strings remain verbatim.
- Country reference administration rejects non-Arab ISO codes locally, while
  backend validation remains authoritative. Country mutations invalidate the
  shared snapshot cache. Reference management permissions are unchanged.

## Shared behavior

One React Query identity caches the snapshot for one hour. Multiple selectors,
chips and displays reuse the same request. Inactive/legacy city rows are not new
options. Search matches Arabic or English without modifying canonical values.
Each modal renders at most 20 matching options (plus optional clear); all 69
Algerian regions are reachable across pages. Country change remounts only the
dependent picker, resetting its own page/search, not its parent form.

Loading failures expose retry inside the modal. Region selection requires a
country; a saved legacy value can still be displayed and explicitly cleared.
Selections use existing IDs and canonical English strings. Public catalog reads
suppress unauthorized-session events, so a reference-loading failure cannot
log out an administrator. No auth/cookie/token logic was modified.

The admin remains English-language; Arabic search works, but this work does not
add an admin-wide language switch.

The checked-in OpenAPI contract and generated types are synchronized with the
backend regional schema. No backend change, database write, account login or
new migration was required for this admin-only wiring.

## Verification

Focused local UI tests cover shared query reuse, English/Arabic search, all 69
regions, canonical selection, legacy preservation/clearing, disabled-without-country,
retry, country-switch reset, named/dependent filter chips, organization mutation
payloads, restored job URLs/API filtering, and read-only job reference display.

These are isolated mocked API tests, not real organization saves or session changes.

Results: 309 tests across the existing 43-file admin suite passed. The expanded
six-file location/reference check passed all 14 tests, including the two new
country-management checks. Final lint, TypeScript/production build, and generated
OpenAPI type-drift checks passed. A read-only call to the local endpoint confirmed
22 countries / 355 selectable regions. No browser visual acceptance is claimed.
