# Phase 4 and 5 start checkpoint

Status: complete on 4 October 2026.

## Phase 4 delivered in this cycle

- Billing workspace with backend-paginated subscriptions, invoices, payments, checkout sessions, and webhook events.
- Subscription and invoice details with organization context and secure first-party PDF download.
- Privacy workspace with deletion, export, and legal-hold queues.
- Governed cancellation, export retry, legal-hold creation, and legal-hold release confirmations.
- Permission-aware navigation and routes for billing and privacy roles.

Card-gateway cancellation, refund, and retry actions are not exposed. They remain gated until the production payment provider contract is defined and tested.

## Phase 5 delivered in this cycle

- Support inbox with saved SLA queues, filtering, backend pagination, and headline reporting.
- Case detail with requester, organization, SLA, safe linked context, conversation, event history, assignment, priority/status controls, public replies, and visibly distinct internal notes.
- Separate permissions for reading, managing, and assigning support cases.

## Completed Phase 5 scope

- Company and job-seeker support entry points now provide authenticated case submission and customer-visible conversations.
- Attachments are private, queued for malware inspection, and only downloadable after a clean result.
- Customer and administrator in-app notifications are queued for case activity and SLA breaches.
- The scheduler escalates newly breached first-response or resolution deadlines every five minutes.

## Contract and verification

- The Laravel OpenAPI document is copied to `contracts/tawzeef-api.yaml` and generated types are checked for drift.
- The admin project is verified with lint, unit tests, TypeScript, and a production build.
- Backend implementation evidence is recorded in the Laravel repository.
