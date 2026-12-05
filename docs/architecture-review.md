# Admin structure and frontend architecture review

The admin now follows the customer app's feature and concern ownership model. This is a source-organization refactor: existing route URLs, backend operations, permission rules, request payloads, query keys and form behavior are preserved.

## File and folder tree

The complete current source and test tree is in [structure-tree.txt](structure-tree.txt). Regenerate it with `node scripts/print-structure.mjs --write`. [structure-moves.json](structure-moves.json) records the initial 93 source/test moves. The later test separation is recorded in [test-moves.json](test-moves.json); [service-refactor-map.json](service-refactor-map.json) maps public API methods to their concern implementations.

```text
src/
  app/                         application composition, providers, router, store
  layouts/                     admin shell and navigation
  modules/<feature>/
    pages/
      list/                    list screens
      detail/                  record detail screens
      editor/                  create/edit route screens where needed
      inbox/                   support inbox
      overview/                dashboard
      session/, access/        authentication screens
    components/                feature presentation and forms
      editor/                  reusable record editors where needed
    hooks/                     screen workflows, forms, queries and mutations
    services/
      <feature>Api.ts          thin public API composition
      <concern>/
        api.ts                 HTTP requests for one concern
        types.ts               concern-owned types where needed
        constants.ts           concern values where needed
        mappers.ts             pure response/presentation mapping where needed
      queryKeys.ts             existing query keys where present
      queryInvalidation.ts     existing invalidation policy where present
    validation/                feature form schemas and payload validation
    utils/                     pure feature transformations
    publicApi.ts               explicit cross-feature exports where needed
  shared/                      feature-independent infrastructure and UI
tests/
  app/, layouts/, modules/     tests mirroring implementation concerns
  shared/                      infrastructure and shared UI tests
  integration/                 cross-feature server pagination contracts
  support/                     test setup and fixtures
```

Features only contain folders they need. Shared and feature code use the same responsibility names: services, components, hooks, validation and utils. Pure helpers live in `utils/<concern>`.

Shared components are grouped into branding, data, feedback, filters, forms, layout, locations, navigation and records. Feature components likewise use concern folders (for example support assignment/attachments/context/editor and organization plans/records/editor). Shared pure helpers live in `utils/<concern>`, hooks in `hooks/<concern>`, form fields in components/forms, validation in validation/filters, and location/pagination service helpers in dedicated folders. HTTP/generated contracts live in services; realtime and styles retain dedicated infrastructure folders.

Brand assets previously in `public/` now live in `src/shared/assets/branding/`. The logo component imports its SVG and the HTML favicon references the source asset, so Vite resolves and hashes both in the production build. Asset contents and presentation remain unchanged. [component-concern-moves.json](component-concern-moves.json) records all 73 component/helper/test/asset moves in this stage. Tests remain outside implementation and mirror the moved concerns. Architecture checks reject components directly in flat shared/feature component folders.

## Refactoring completed

- Moved feature `api` adapters to `services`, form schemas to `validation`, and feature `lib` helpers to `utils`. Centralized existing query keys/invalidation alongside each feature's services.
- Grouped page routes by concern. Tests now live outside implementation in the top-level `tests/` tree. Moved user presentation helpers out of pages into `utils`; moved user-role, permission and organization editors into `components/editor`.
- Updated static imports, lazy route imports, public entry points, styles and test mocks to the new paths. Route URL definitions and backend endpoints retain their existing behavior.
- Extracted Jobs, Billing, Applications, Audit, Dashboard, Support Inbox and Reference Data page workflows into feature hooks. Existing organization-detail and support-detail workflows retain their feature-owned hooks. Reference-data create/update/status/delete actions now belong to its workflow hook.
- Kept dashboard date calculations in `utils/dateRange` and its date-range form/dialog in `components/DashboardRangeDialog`.
- Replaced ten repeated URL-filter serializers with `shared/utils/filters/filterSearchParams`. Each call preserves its previous handling of empty strings, undefined values, numeric zero and false; the helper does not add trimming or coercion rules.
- Replaced fifteen repeated list-envelope mappings with `shared/services/pagination/listPage`. Item arrays and server pagination are passed through without client slicing or new defaults. Generic inference preserves distinct support messages, events and attachment types.
- Retained permission checks, cancellation signals, query placeholder/cache behavior, pagination resets and mutation invalidation. Billing list refresh uses the shared bounded realtime fallback policy.
- Separated 55 test files and two test-support files from `src`. Production TypeScript settings no longer include Vitest or testing-library globals. `tsconfig.tests.json` independently type-checks tests, and the build still checks both projects. Vitest discovers tests under `tests/` and measures implementation coverage under `src/`.
- Split 111 request methods into 39 concern-owned `api.ts` modules across the 17 public API entry points. Public entry points compose the same methods and re-export their previous types/constants/helpers, matching the customer app's public API pattern. All 111 request method syntax trees match their pre-split implementations.

Course services separate catalog, curriculum, categories and video hosts. Support separates cases, messages, history, attachments, assignees and reporting. Organizations separate directory, records, support context, moderation and ownership; users separate directory, records, support context and access. Billing separates records and retention; privacy separates queues, exports, deletion requests and legal holds; reports separate analytics, saved views and exports. Smaller APIs remain one concern without artificial endpoint-per-file splitting.

## Dependency checks

`npm run architecture:check` now prevents test files or test imports in production source, implementations inside root API composition files, feature `api/forms/lib` folders, ungrouped page files, helpers/editors under pages, UI dependencies in feature services, and shared imports of feature/app internals. It protects nine complex screen boundaries against direct form/query/mutation/API construction and preserves the existing support public-API checks.

Cross-feature integrations should use intentional public entry points. Auth consumers retain the established session-context API. Small screens may remain self-contained; substantial asynchronous workflows belong in hooks and reusable feature UI belongs in components.

The customer app's session QueryClient implementation lives in `services/query/sessionQueryClient`; its route-navigation context lives in `shared/navigation`. Previous composition paths re-export the same instances for compatibility. Customer feature/shared/hook imports are checked against app-composition dependencies.

## Verification

Final validation after test separation and API splitting passed on 4 December 2026: `architecture:check`, `api:check`, `lint`, all 357 admin tests across 55 files via `test`, and both TypeScript projects plus production bundling via `build`. Existing coverage includes URL-value characterization, server pagination, edited forms, page workflows and realtime behavior. All 111 extracted request method syntax trees matched their pre-split bodies. This is automated regression verification; no live production or manual browser acceptance was performed in this refactor.

Customer architecture/build/lint and session/realtime, UI wiring and page-loading checks passed during the preceding dependency refactor. The admin reorganization does not change customer source files.

Changes remain local. No commit, push or deployment is part of this refactor.

## Final shared naming alignment

Shared now uses the module vocabulary: services, components, hooks, validation and utils, alongside assets/config/realtime/styles infrastructure. The old shared api/forms/lib/navigation directories are removed. HTTP and generated-contract infrastructure lives in shared/services; form UI in components/forms; useAdminForm in hooks/forms; filter validation in validation/filters; navigation helpers in utils/navigation. Date, money, text and query-string helpers are separate concern modules; the mixed formatting and form facades were removed and all named imports rewired. Module utilities are grouped under audit/changes, dashboard/charts and dates, and users/presentation.

Thirteen empty source/test/public folders were removed using empty-directory deletion only. The regenerated structure-tree.txt shows the final paths. shared-alignment-moves.json records this stage; prior move maps are historical. Architecture checks reject the old shared names and flat utility files.
