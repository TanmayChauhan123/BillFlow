# Technical and product decisions

These are the decisions that shaped the current implementation. They should be read alongside the code and the commit history.

## 1. PostgreSQL with Prisma instead of a document database

- **Chose:** PostgreSQL with Prisma 6.
- **Rejected:** A document database or loosely structured JSON storage for the primary billing records.
- **Why:** Users, subscriptions, collaborators, invoices, credit notes and audit events have clear relational constraints. Foreign keys and unique constraints are valuable for financial records. Prisma provides typed model access and migrations.

## 2. Exact decimal money instead of floating-point values

- **Chose:** PostgreSQL `Decimal(12,2)` for subscription prices, invoice amounts and credit-note amounts.
- **Rejected:** Floating-point columns for persisted currency.
- **Why:** Binary floating-point can introduce rounding artifacts. Currency values need fixed precision and predictable comparisons.

## 3. Explicit collaborator join table instead of a JSON list

- **Chose:** `SubscriptionCollaborator` with foreign keys and a unique `(subscriptionId, userId)` constraint.
- **Rejected:** Storing collaborator IDs in a JSON/array field on Subscription.
- **Why:** The relationship is many-to-many and needs referential integrity, efficient access checks and a place to record when membership was created.

## 4. Separate append-only history, notes and credit-note records

- **Chose:** `InvoiceHistory`, `InvoiceNote` and `CreditNote` as separate tables related to Invoice.
- **Rejected:** Mutating one invoice row to represent every historical change or storing all notes/credits in a single text field.
- **Why:** Paid invoices must remain immutable. Separate records preserve who did what and when, support a readable timeline, and keep credit notes as independent financial records.

## 5. Server-side authorization and filtering

- **Chose:** Role/ownership checks in Express middleware/controllers and database queries for search, filters, sorting and pagination.
- **Rejected:** Hiding buttons in React or loading all invoices and filtering them in the browser.
- **Why:** Client-side controls are not a security boundary. Server-side filtering enforces the assignment requirement and limits data sent to the browser.

## 6. Soft archive subscriptions

- **Chose:** `archivedAt` timestamp on Subscription.
- **Rejected:** Hard-deleting subscriptions when they are archived.
- **Why:** Existing invoices and their audit history must remain accessible. A timestamp allows restore while preventing future invoice generation for archived subscriptions.

## 7. Due-date-scoped alert dismissal

- **Chose:** `AlertDismissal` stores the invoice ID and the due-date value dismissed, with a unique pair constraint.
- **Rejected:** A permanent `isDismissed` boolean on Invoice.
- **Why:** A due-date change should create a new alert identity. A permanent boolean would suppress the alert even if the new due date later passed.

## 8. UI toolbar layout — later reversed

- **Chose initially:** The subscription search and status selector were presented together in the original left-aligned control layout.
- **Changed to:** Search aligned at the far left and the subscription status selector aligned at the far right.
- **Why the decision changed:** Reviewing the rendered page showed that the controls were easier to scan when the search action and status scope occupied opposite ends of the toolbar. The layout was adjusted after visual feedback rather than keeping the first arrangement.

## 9. Keep the backend as a modular monolith

- **Chose:** One Express API organised into routes, controllers, middleware and Prisma configuration.
- **Rejected:** Splitting the assignment into multiple microservices.
- **Why:** The domain is small enough for one deployable API. A modular monolith reduces operational complexity while keeping responsibilities separated in code.
