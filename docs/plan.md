# Implementation plan

## Work sequence

The work was split into practical implementation and verification sessions. The sequence prioritised the data model and authorization rules before building the UI that depends on them.

| Session | Focus | Why this order |
|---|---|---|
| 1 | Repository setup, PostgreSQL/Prisma schema, authentication and role model | The rest of the application depends on stable identities and data relationships. |
| 2 | Subscription CRUD, owner assignment, collaborator access, archive/restore | Subscription visibility and ownership determine which invoices a user may access. |
| 3 | Invoice creation/list/detail, server-side filters, lifecycle transitions and validation | This is the core billing workflow and the source of history/receivable data. |
| 4 | Credit notes, notes/history, bulk generation, CSV export, dashboard and overdue alerts | These features depend on invoice state and subscription data. |
| 5 | React pages, navigation, forms, tables, dashboard charts and integration | The frontend was connected after the principal API flows existed. |
| 6 | Manual regression, UI polish, documentation and deployment preparation | The final pass checks real workflows and prepares the reviewer-facing artifacts. |

## Estimated versus actual

The assignment brief suggested roughly 12 hours as a sizing guide. Work on this project took place across multiple sessions over several calendar days (the working files and screenshots show activity from 5–9 December 2026). Exact focused hours were not recorded, so this document does not invent a precise total.

Before submitting, replace this paragraph with an honest estimate if you can reconstruct your focused working time from your calendar or terminal history.

The work took longer than a simple CRUD implementation because role-scoped access, invoice state rules, audit records, bulk operations and frontend/backend integration required separate implementation and verification passes.

## What was built first and why

- Database relationships and authentication came first because ownership and role checks are foundational.
- Subscription access and collaborator relationships were implemented before invoice permissions.
- Invoice state transitions and history were implemented before dashboard and alert views, because those views depend on reliable invoice states.
- Frontend integration followed the API so screens could use stable endpoints and response shapes.
- Manual testing was done against realistic seeded data rather than relying only on visual rendering.

## Scope cuts

The project stayed within the ten required goals. Optional stretch features were not prioritised: payment gateway integration, customer self-service portal, automated reminder emails, tax calculation, multi-currency, proration and usage-based charges.

## Verification status at documentation time

Manual checks recorded in the working session include a successful Vite production build; invoice search/status/owner/overdue filters; amount sorting; Draft edits; Draft → Issued → Paid; Issued due-date edits; invoice notes/history; credit-note creation and over-credit rejection; and overdue alert creation/dismissal.

Still to verify before claiming all ten goals complete: alert reappearance after a due-date change, Account Manager regression across all restricted actions, archive/restore, bulk-generation edge cases, CSV contents, and the deployed application. Update this section after those checks.
