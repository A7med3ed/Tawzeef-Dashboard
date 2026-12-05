# Admin frontend architecture

Status: accepted for Phase 0 on 30 September 2026.

## Boundary

`tawzeef-admin-web` is an independent browser application. It does not import source files from the Tawzeef customer frontend and does not connect to the database. Laravel remains the only business API and authorization authority.

The project owns its package lock, environment contract, tests, CI, build artifact, releases, and rollback process. Local development runs directly with Vite at `http://localhost:5174`; the production deployment uses a dedicated admin origin.

## Technology decisions

- React, TypeScript, Vite, and React Router provide the application runtime.
- TanStack Query owns all remote data.
- Redux Toolkit/Redux Persist may store only non-sensitive display preferences.
- Tailwind CSS and Lucide React provide design tokens and icons.
- Formik/Yup are available for complex forms.
- OpenAPI is pinned under `contracts/` and generates TypeScript types.
- Sanctum cookie authentication and CSRF protection are used for the browser session.
- Reverb invalidates queries after authorized realtime events; the API remains authoritative.

## Dependency direction

```text
app ───────► layouts ───────► modules ───────► shared
 │              │                │
 └───────────────────────────────────────────► shared
```

- `app` composes providers, routing, global configuration, and the store.
- `layouts` arrange global admin navigation and content regions.
- `modules/<domain>` own their pages, routes, API adapters, queries, mutations, schemas, components, and tests.
- `shared` is domain-neutral and may not import `app`, `layouts`, or `modules`.
- Modules may consume shared code but may not reach into another module's private folders.
- Cross-module links use route builders. Cross-domain data comes from API contracts or an intentionally exported module API.
- Generated code is never edited manually.

## State rules

| State | Owner | Persistence |
|---|---|---|
| API records and permissions | TanStack Query | Memory/cache only |
| Authenticated session | Laravel/Sanctum, reflected in a query | Secure cookie; no browser token persistence |
| Filters, sort, page | URL search parameters | URL |
| Sidebar and density | Redux preferences | Local storage allowed |
| Form input | Component/Formik state | No persistence unless explicitly approved |
| PII, CVs, invoices, cases, audit rows | Never Redux Persist | No local persistence |

## Module contract

Every domain module uses this shape when the folders are needed:

```text
modules/<domain>/
  services/     Concern folders (api/types/mappers) and thin public API composition
  components/   Domain-specific UI
  hooks/        Query/mutation orchestration
  pages/        Route entry points grouped by list/detail/editor or other concern
  routes/       Lazy route definitions and builders
  validation/   Form and URL validation
  types/        View models not already generated
  utils/        Domain-only transformations
  publicApi.ts  Deliberately small cross-feature surface where needed
```

See the [current source/test tree](structure-tree.txt) and [implemented refactor and checks](architecture-review.md). Tests live in top-level `tests/`, mirroring implementation concerns, with fixtures/setup under `tests/support` and cross-feature contracts under `tests/integration`. Production source must not import tests or test libraries. Feature page folders contain screen entry points; reusable editors and presentation helpers belong in components and utils.

An existing `services/<feature>Api.ts` entry point combines concern APIs without constructing HTTP requests. Endpoint implementations belong in `services/<concern>/api.ts`; related types, constants and pure mapping helpers live beside them. Query keys and invalidation keep their existing ownership. Public imports remain stable while concern files can evolve independently.

## API workflow

1. Backend endpoint, permission, error cases, pagination, and audit behavior are implemented and tested.
2. `docs/openapi.yaml` is updated in the backend change.
3. The contract is synchronized with `npm run api:sync -- <path>`.
4. Types are regenerated with `npm run api:generate`.
5. The module consumes generated DTOs through a small API adapter.
6. `npm run check` prevents committed contract/type drift.

## Scalability rules

- All growing lists use backend pagination.
- Routes and heavy feature code are lazy-loaded.
- Query keys are hierarchical and centralized by domain.
- No single catch-all admin API service is allowed.
- No wildcard permission or unrestricted admin mutation endpoint is allowed.
- Large exports, broadcasts, scans, and analytics run asynchronously.
- Each module can be feature-flagged independently.
- The customer and admin applications can be deployed or disabled independently.
