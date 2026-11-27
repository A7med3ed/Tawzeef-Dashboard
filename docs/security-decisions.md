# Admin security and governance decisions

Status: accepted baseline for Phase 0.

## Authorization

- Laravel is authoritative for the `admin` role and effective permissions.
- The frontend hides unauthorized navigation/actions and presents a 403 state, but never treats that as sufficient authorization.
- There is no wildcard “super-admin bypass” endpoint.
- Existing final-active-admin, self-moderation, account-type immutability, and privilege-escalation guards remain mandatory.

## Sensitive information

- Collection screens minimize PII.
- CVs, contact details, privacy exports, support attachments, invoices, and provider events use explicit permissioned access.
- Sensitive reveal/download events must be auditable and rate-limited.
- Tokens, passwords, full provider payloads, raw CV contents, and secrets are never placed in logs, audit diffs, Redux, or local storage.

## Mutations

- Suspension, rejection, moderation, deletion, refund, legal-hold, and permission changes require an in-app confirmation and reason.
- Irreversible actions require typed confirmation.
- Payment mutations require idempotency.
- The UI shows current state, intended next state, and consequences before submission.
- Backend conflicts are displayed with a copyable request ID.

## Session and browser boundary

- Use Sanctum secure cookie sessions and CSRF protection.
- Production must use HTTPS, secure cookies, explicit CORS origins, explicit Sanctum stateful domains, and explicit Reverb origins.
- The admin origin uses a restrictive CSP, `frame-ancestors 'none'`, no search indexing, and no third-party scripts unless reviewed.
- MFA/step-up authentication is required before production access-control, refund, sensitive reveal, or permanent-delete workflows are enabled.
- User impersonation is excluded from the initial product.

## Audit minimum

Every sensitive mutation records actor, subject, action, timestamp, request ID, reason, and redacted old/new values. Rejected privilege escalations and repeated sensitive-access denials should produce security telemetry without leaking submitted secrets.
