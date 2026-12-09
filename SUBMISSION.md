# Submission

Complete the remaining placeholders only after GitHub and production deployment are verified. This file is intended to be the first document the reviewer opens.

## Links

- **GitHub repository:** `https://github.com/TanmayChauhan123/BillFlow`
- **Live application:** `ADD_DEPLOYED_FRONTEND_URL`

## Notes for the reviewer

BillFlow is a subscription billing management application with Billing Admin and Account Manager roles. If the selected free hosting provider sleeps while idle, the first request may take time to wake the service; update this note with the actual provider behavior after deployment.

## Demo credentials

These credentials are defined by the development seed script. Keep them only if the deployed demo database is intentionally seeded with these accounts.

| Role | Email | Password |
|---|---|---|
| Billing Admin | `admin@billflow.demo` | `Admin@12345` |
| Account Manager — Alex Morgan | `alex@billflow.demo` | `Alex@12345` |
| Account Manager — Sarah Chen | `sarah@billflow.demo` | `Sarah@12345` |

## Stack

| Layer | What was used | Why |
|---|---|---|
| Frontend | React 19, Vite, React Router, Axios | Component-based SPA and API integration |
| Backend | Node.js, Express, Zod | REST API, middleware and request validation |
| Database | PostgreSQL, Prisma 6 | Relational integrity and exact decimal money |
| Hosting | **Fill after deployment** | Free-tier hosting selected for the assignment |

## Goal checklist

Update these statuses after completing the remaining tests. “Implemented” is not the same as “fully verified.”

| # | Goal | Initial status | Notes |
|---|---|---|---|
| 1 | Accounts and roles | Partial — final regression pending | Admin and Account Manager flows exist; repeat all forbidden-action checks as an Account Manager. |
| 2 | Subscriptions | Partial — final regression pending | Creation, owner selection, collaborator UI and detail view checked; archive/restore and full AM permissions remain to be rechecked. |
| 3 | Invoices | Done for exercised flows | Creation, subscription preselection, invoice list/detail and editing checked. |
| 4 | Invoice lifecycle | Done for exercised flows | Draft → Issued → Paid, issued due-date edit, credit note and over-credit rejection checked; void reason path still needs a final check. |
| 5 | Collaborators | Partial — final regression pending | Admin collaborator UI and saved collaborator visibility checked; repeat AM permission checks. |
| 6 | Finding invoices | Done for exercised flows | Search, status, owner, overdue filters, amount sorting and pagination display checked. |
| 7 | Bulk generation and CSV | Partial — production/data regression pending | Backend implementation and a bulk run were tested; verify current-period edge cases and downloaded CSV content before final claim. |
| 8 | Dashboard | Partial — data regression pending | Dashboard loaded and displayed metrics/charts; verify calculations against final seeded data. |
| 9 | Immutable history | Done for exercised flows | Creation, note, due-date, status and credit-note events appeared in the timeline. |
| 10 | Overdue alerts | Partial — reappearance pending | Overdue alert appeared, Admin dismissal removed it; test reappearance after due-date change and restore the test invoice due date. |

## How much time did you actually spend?

**Fill in your honest estimate before submitting.** Work took place across multiple sessions from 5–9 December 2026. Exact focused hours were not tracked.

## What would you do next, with another 12 hours?

Potential follow-up work: complete automated API and integration tests, improve database query/index performance with production-like data, add a background job for bulk billing, add email delivery, and improve operational logging/monitoring.

## What are you least happy with in this codebase, and why?

**Personalise this answer before submitting.** A reasonable starting point is that the project has more manual verification than automated regression coverage, and a few UI/data-display polish items remain. Explain which trade-off you would address first and why.
