# Phase 0 admin wireframes

Status: accepted structural wireframes. These define hierarchy and responsive behavior, not final visual polish.

## Desktop shell and dashboard

```text
┌───────────────┬────────────────────────────────────────────────────────────┐
│ Landaskab Admin │ Global search                  ENV   Alerts   Administrator │
├───────────────┼────────────────────────────────────────────────────────────┤
│ Dashboard     │ Dashboard                       Date range · Granularity    │
│ Marketplace   │ ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐       │
│  Users        │ │ Accounts │ │ Companies│ │ Jobs     │ │ Apps     │       │
│  Companies    │ └──────────┘ └──────────┘ └──────────┘ └──────────┘       │
│  Jobs         │ ┌──────────────────────────┐ ┌──────────────────────────┐  │
│  Applications │ │ Growth trend             │ │ Attention queues         │  │
│ Learning      │ │                          │ │ Verification · Billing   │  │
│ Governance    │ └──────────────────────────┘ └──────────────────────────┘  │
│ System        │                                                            │
└───────────────┴────────────────────────────────────────────────────────────┘
```

## Collection page

```text
┌────────────────────────────────────────────────────────────────────────────┐
│ Users                                              [Primary action if any] │
│ Search…  Status ▾  Role ▾  More filters ▾                     Reset       │
├────────────────────────────────────────────────────────────────────────────┤
│ □  Identity              Type        Status     Last activity     Actions │
│ □  Name · email          Job seeker  Active     2 hours ago          ···  │
│ □  Name · email          Employer    Suspended  3 days ago           ···  │
├────────────────────────────────────────────────────────────────────────────┤
│ 1–25 of 248                             25 per page       ‹  1  2  3  ›    │
└────────────────────────────────────────────────────────────────────────────┘
```

Filters, sorting, page, and page size live in the URL. Row menus contain only low-risk navigation. Destructive actions begin from detail context.

## Detail page

```text
┌────────────────────────────────────────────────────────────────────────────┐
│ ‹ Users   Name / Company / Record ID                   Status ··· Actions │
│ Summary identity and safe metadata                                         │
├───────────────────────────────────────────────┬────────────────────────────┤
│ Overview | Related | Privacy | Activity       │ Contextual actions         │
│                                               │ Current state               │
│ Independently loaded tab content              │ Allowed next actions        │
│                                               │ Permission explanation      │
│                                               │ Linked support case         │
└───────────────────────────────────────────────┴────────────────────────────┘
```

Sensitive fields are redacted until an authorized reveal action. Each reveal is auditable.

## Dangerous action dialog

```text
┌────────────────────────────────────────────────────┐
│ Suspend organization                         [×]  │
│ Current: Active  →  Next: Suspended                │
│ Consequences and affected platform capabilities    │
│ Reason *                                            │
│ [                                                  ]│
│ Required typed confirmation for irreversible action│
│                              [Cancel] [Confirm]     │
└────────────────────────────────────────────────────┘
```

The dialog traps focus, returns focus on close, prevents duplicate submission, shows the backend conflict/request ID, and never uses browser `confirm()`.

## Mobile behavior

```text
┌──────────────────────────┐
│ ☰  Page title     Search │
├──────────────────────────┤
│ Filters (3)       Sort ▾ │
│ ┌──────────────────────┐ │
│ │ Record identity      │ │
│ │ Status · Type        │ │
│ │ Key metadata         │ │
│ │ View details      ›  │ │
│ └──────────────────────┘ │
│                          │
│     ‹  Page 1 of 10  ›   │
└──────────────────────────┘
```

The sidebar becomes a modal drawer, tables become structured cards or an intentionally scrollable table, and detail actions use a bottom sheet/drawer. Critical actions remain accessible by keyboard and screen reader.

## Required screen states

Every route must have loading, empty, filtered-empty, recoverable error, forbidden, not-found, stale/conflict, mutation-pending, success, and narrow-screen states before it is considered complete.
