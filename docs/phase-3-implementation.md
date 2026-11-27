# Phase 3 implementation

Status: complete on 1 October 2026.

## Delivered admin workflows

- Jobs: backend-filtered collection, moderation detail, company and application context, status history, governed pause/close reasons, and safe permanent deletion.
- Applications: backend-paginated global collection, candidate/job/company/date/status filters, restricted detail context, answers and history, backend-provided transitions, mandatory administrator notes, and explicit administrator-history markers.
- Courses: category management, course collection and creation, metadata and thumbnail editing, enrollment summary, section and lesson editing, ordering, lesson/course publishing and archival, safe deletion, and a read-only learner preview.
- Reference data: permission-isolated editors for industries, job titles, skills, countries, currencies, and salary options with search, status, pagination, activation, type-specific fields, and dependency-aware deletion.
- Navigation and routes: lazy-loaded, permission-aware Phase 3 entries integrated into the existing admin shell.

## Backend contract added

- Paginated `GET /api/v1/admin/applications` with search, status, job, organization, candidate, applied-date, sort, and pagination filters.
- Distinct `is_admin_override` application history plus normal audit and notification processing.
- Job moderation taxonomy, moderation options, administrator pause, reason codes, history, and application-count context.
- Course enrollment summary and category dependency detail.
- Reference-data dependency detail for all six governed collections.
- OpenAPI schemas and operations synchronized into `contracts/tawzeef-api.yaml` and regenerated TypeScript types.

## Verification

- Admin frontend: OpenAPI type check, ESLint, Vitest, TypeScript, and production Vite build.
- Laravel API: Pint, OpenAPI validation, PHPStan, route-contract coverage, and focused Phase 3 feature tests.
- Runtime: the Laravel development stack is refreshed, migrations are applied, and the local Vite admin application passes browser smoke checks before handoff.
