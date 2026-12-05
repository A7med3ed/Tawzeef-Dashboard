# Landaskab admin web

Standalone React administration frontend for Landaskab. It is intentionally independent from the customer-facing job-seeker/company frontend and consumes the existing Laravel `/api/v1/admin/*` API.

## Technology

- React 19, TypeScript 6, Vite 8, and React Router 7
- TanStack Query for remote state
- Redux Toolkit/Redux Persist for non-sensitive UI preferences only
- Tailwind CSS 4 and Lucide React
- OpenAPI-generated API types
- Laravel Sanctum cookie authentication and Reverb-compatible realtime configuration

## Local setup

```powershell
npm.cmd install
Copy-Item .env.example .env
npm.cmd run dev
```

The development origin is `http://localhost:5174`; the Laravel API defaults to `http://localhost:8080/api/v1`.
Keep the backend development stack running on port `8080`, then run this frontend directly with Vite. No admin-frontend Docker runtime is required.

## API contract

The project pins a versioned snapshot of the Laravel OpenAPI document. Refresh it and regenerate types with:

```powershell
npm.cmd run api:sync -- C:\path\to\Tawzeef\docs\openapi.yaml
npm.cmd run api:generate
npm.cmd run api:check
```

Generated files under `src/shared/services/generated` are not edited manually.

## Verification

Country and governorate/region selectors use the same database-backed catalog as
the customer frontend (22 Arab countries / 355 regions). Organization editing,
job filtering, named filter chips and location displays are wired consistently.
See [location wiring and preservation rules](docs/location-wiring.md).

```powershell
npm.cmd run check
```

This checks architecture boundaries, OpenAPI type drift, lint, tests, TypeScript, and the production build.

See the [current source/test tree](docs/structure-tree.txt) and [concern-based refactor](docs/architecture-review.md) for feature ownership and workflow boundaries. Implementation lives under `src/`; tests and fixtures live under `tests/`, with separate TypeScript settings. Feature API entry points compose concern-owned `services/<concern>/api.ts` implementations. Regenerate the tree with `node scripts/print-structure.mjs --write`.

## Local production preview

Shared page loaders render through a viewport-fixed body portal so nested Privacy queues and clipped panels cannot constrain the global logo animation. Overlapping loaders keep the page scroll/inert lock until the last loader leaves, then restore the prior state. Focused coverage is in `AppLoadingState.test.tsx` and the Privacy navigation/history tests.

Use `SectionLoadingState` for support platform context, user/organization record tabs and saved report/export panels. It stays inline without a portal, scroll lock or inert background; `LoadingState` remains reserved for blocking page loads.

```powershell
npm.cmd run build
npm.cmd run preview
```

The preview is served at `http://localhost:4174`. Normal development remains at `http://localhost:5174` with hot reload.

See [Architecture](docs/architecture.md), [Phase 0 completion](docs/phase-0-completion.md), [Phase 1–2 implementation](docs/phase-1-2-implementation.md), [wireframes](docs/wireframes.md), [backend contract](docs/backend-contract.md), and [security decisions](docs/security-decisions.md).

## Company plans and support alignment (20 October 2026)

Organization plan summaries show free/no-expiry Starter, 30-day paid prices, current support benefit and role-selection eligibility. API `monthly_price` values are whole currency units; financial record amounts are minor units. Billing screens separate derived current access from preserved provider records. Free-only companies appear in Organizations, not as artificial billing subscriptions. Paid reports apply the same 30-day/date/status eligibility rules and report free Starter separately; the compatibility `mrr` key is labeled 30-day plan value, not guaranteed recurring revenue. Existing completed exports are immutable; new reports use updated cache/query versions.

New Professional/Business cases start High; Starter/personal cases start Normal. The inbox prioritizes open cases by Urgent/High/Normal/Low. Case detail explains the current plan benefit separately from stored priority, staff overrides and SLA escalation. Existing deadlines and ticket history are not rewritten. Both contracts are synchronized; this alignment requires no further migration. Verification was static only (types/PHPStan/syntax), with no test suites or live UI acceptance.
