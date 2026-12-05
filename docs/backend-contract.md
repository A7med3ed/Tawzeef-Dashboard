# Laravel backend contract baseline

Status: reviewed for Phase 0 on 30 September 2026.

## Existing authentication contract

- `POST /api/v1/auth/admin/login` accepts the web client payload and creates a session only for an active, email-verified Platform Administrator. Employers (including organization administrators) and job seekers are rejected before authentication. The shared `/auth/login` endpoint remains available to the public frontend and mobile clients.
- `GET /api/v1/me` returns `role`, immutable `account_type`, and `effective_permissions`; it is sufficient as the initial admin session bootstrap.
- `POST /api/v1/auth/logout` ends the session.
- Browser mutations initialize CSRF through `/sanctum/csrf-cookie` and use credentialed requests.
- Every admin API and page requires an active account, the `admin` business role, and the route's explicit permission. Direct permissions alone never grant admin API access.

No separate admin identity store or second backend is required.

## Existing admin API groups

| Group | Existing contract |
|---|---|
| Users | List/detail/status/role/direct permissions |
| Organizations | List/detail/update/verify/reject/suspend/archive/restore/delete/trust/ownership transfer |
| Jobs | List/detail/close/delete |
| Applications | Detail/administrator transition |
| Courses | Categories, courses, thumbnails, sections, lessons, ordering, lifecycle |
| References | Six governed reference types with CRUD and activation state |
| Privacy | Legal holds and deletion requests |
| Reports | Overview and time-series trends |
| Audit | Paginated list and detail |

The pinned OpenAPI snapshot is the executable Phase 0 baseline. It documents available behavior only; future paths are added to OpenAPI in the same backend change that implements and tests them.

## New contracts by phase

| Phase | Contract additions |
|---|---|
| 1 | Optional attention counts and any missing admin bootstrap metadata |
| 2 | Admin-safe job-seeker profile/related records; organization members, invitations, applications, billing summary, and subject timeline |
| 3 | Paginated application list; moderation history/reasons; optional job pause; safe dependency details |
| 4 | Admin billing collections/details/downloads; export operations; richer deletion detail; gateway-backed mutations only after provider approval |
| 5 | Support cases, messages, attachments, events, assignment, SLA, notifications, and linked entities |
| 6 | Advanced reports, queued exports, targeted announcements, delivery summaries, and redacted operations health |

## Contract rules

- New paths live under `/api/v1/admin/*` and use `auth:sanctum`, `account.active`, `role:admin`, and an explicit permission.
- Growing collections return `meta.pagination` with `current_page`, `per_page`, `total`, and `last_page`; `per_page` is capped at 100.
- Mutations reject unexpected input and use typed Form Requests/DTOs.
- Sensitive actions require a reason, use a transaction, and write an audit event.
- Invalid transitions return a stable conflict code.
- Sensitive reveal/file/export/payment actions are rate-limited.
- Error responses expose the request ID but never secrets or stack traces.
- OpenAPI, implementation, tests, and regenerated admin types ship together.

## Billing decision

Landaskab billing is card-payment-gateway only. The admin product will not introduce cash, bank-transfer, wallet, or manual offline-payment controls. The `local` gateway remains development/test-only. A production provider adapter and its commercial account are a required approval gate before Phase 4 mutation work; the UI and domain contract remain provider-neutral until that selection is made.
