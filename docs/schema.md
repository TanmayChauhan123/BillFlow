# Database schema

The database is PostgreSQL. Prisma models map to relational tables. The schema uses UUID string identifiers, PostgreSQL enums for constrained state fields, `Decimal(12,2)` for money, and `DATE` columns for billing dates.

## Enums

| Enum | Values |
|---|---|
| `Role` | `BILLING_ADMIN`, `ACCOUNT_MANAGER` |
| `BillingCycle` | `MONTHLY`, `ANNUAL` |
| `InvoiceStatus` | `DRAFT`, `ISSUED`, `PAID`, `VOID` |
| `HistoryEventType` | `CREATED`, `STATUS_CHANGED`, `DUE_DATE_CHANGED`, `CREDIT_NOTE_CREATED`, `NOTE_ADDED` |

## Tables and columns

### User

| Column | Prisma type | Notes |
|---|---|---|
| `id` | `String` | UUID primary key |
| `name` | `String` | User display name |
| `email` | `String` | Unique login email |
| `password` | `String` | bcrypt password hash; never return to clients |
| `role` | `Role` | Defaults to `ACCOUNT_MANAGER` |
| `createdAt` | `DateTime` | Defaults to current timestamp |
| `updatedAt` | `DateTime` | Maintained by Prisma `@updatedAt` |

Relations: owns many subscriptions; has many collaborator memberships; creates many invoices; acts on many history events; authors many invoice notes; creates many credit notes; and dismisses many alerts.

### Subscription

| Column | Prisma type | Notes |
|---|---|---|
| `id` | `String` | UUID primary key |
| `customerName` | `String` | Customer/company name |
| `billingEmail` | `String` | Billing contact |
| `planName` | `String` | Plan label |
| `billingCycle` | `BillingCycle` | Monthly or annual |
| `price` | `Decimal(12,2)` | Exact decimal price |
| `startDate` | `DateTime @db.Date` | Calendar date |
| `archivedAt` | `DateTime?` | Null means active; timestamp means archived |
| `createdAt` | `DateTime` | Creation timestamp |
| `updatedAt` | `DateTime` | Prisma-managed update timestamp |
| `ownerId` | `String` | Required FK to `User` |

Relations: belongs to one owner; has many collaborator join rows; has many invoices.

Indexes: `ownerId`, `archivedAt`, `customerName`, `billingEmail`.

### SubscriptionCollaborator

| Column | Prisma type | Notes |
|---|---|---|
| `id` | `String` | UUID primary key |
| `subscriptionId` | `String` | FK to Subscription |
| `userId` | `String` | FK to User |
| `createdAt` | `DateTime` | Membership creation timestamp |

Unique constraint: `(subscriptionId, userId)`. Index: `userId`.

This is the explicit many-to-many join table between `Subscription` and `User`, with its own ID and creation timestamp.

### Invoice

| Column | Prisma type | Notes |
|---|---|---|
| `id` | `String` | UUID primary key |
| `invoiceNumber` | `String` | Unique human-readable invoice identifier |
| `periodStart` | `DateTime @db.Date` | Billing period start |
| `periodEnd` | `DateTime @db.Date` | Billing period end |
| `amount` | `Decimal(12,2)` | Exact invoice amount |
| `dueDate` | `DateTime @db.Date` | Payment due date |
| `status` | `InvoiceStatus` | Defaults to `DRAFT` |
| `voidReason` | `String?` | Reason when invoice is voided |
| `createdAt` | `DateTime` | Creation timestamp |
| `updatedAt` | `DateTime` | Prisma-managed update timestamp |
| `subscriptionId` | `String` | FK to Subscription |
| `createdById` | `String` | FK to User who created it |

Unique constraints: `invoiceNumber` and `(subscriptionId, periodStart, periodEnd)`. Indexes: `(status, dueDate)`, `createdAt`, `subscriptionId`.

Relations: belongs to one subscription and one creator; has many credit notes, history events, notes and alert-dismissal records.

### CreditNote

| Column | Prisma type | Notes |
|---|---|---|
| `id` | `String` | UUID primary key |
| `amount` | `Decimal(12,2)` | Exact credit amount |
| `reason` | `String` | Required explanation |
| `createdAt` | `DateTime` | Creation timestamp |
| `invoiceId` | `String` | FK to the Paid invoice |
| `createdById` | `String` | FK to the creating user |

Index: `invoiceId`. A credit note is a separate record and does not mutate the original invoice amount.

### InvoiceHistory

| Column | Prisma type | Notes |
|---|---|---|
| `id` | `String` | UUID primary key |
| `eventType` | `HistoryEventType` | Event category |
| `oldStatus` | `InvoiceStatus?` | Previous status, when relevant |
| `newStatus` | `InvoiceStatus?` | New status, when relevant |
| `description` | `String` | Human-readable event description |
| `metadata` | `Json?` | Additional event context |
| `createdAt` | `DateTime` | Event timestamp |
| `invoiceId` | `String` | FK to Invoice |
| `actorId` | `String` | FK to User who performed the action |

Index: `(invoiceId, createdAt)`. History rows are append-only through the application; no edit/delete endpoint is exposed.

### InvoiceNote

| Column | Prisma type | Notes |
|---|---|---|
| `id` | `String` | UUID primary key |
| `content` | `String` | Note body |
| `createdAt` | `DateTime` | Creation timestamp |
| `invoiceId` | `String` | FK to Invoice |
| `authorId` | `String` | FK to User who wrote the note |

Index: `(invoiceId, createdAt)`. Notes are stored separately and represented in the invoice timeline.

### AlertDismissal

| Column | Prisma type | Notes |
|---|---|---|
| `id` | `String` | UUID primary key |
| `dismissedDueDate` | `DateTime @db.Date` | Due-date value for which the alert was dismissed |
| `createdAt` | `DateTime` | Dismissal timestamp |
| `invoiceId` | `String` | FK to Invoice |
| `dismissedById` | `String` | FK to Admin who dismissed it |

Unique constraint: `(invoiceId, dismissedDueDate)`. Index: `invoiceId`.

Storing the due date alongside the dismissal is intentional: a later due-date change creates a different alert identity, allowing an overdue alert to return when the new due date passes.

## Relationship cardinality

- `User` 1 → many `Subscription` through the owner relation.
- `User` many ↔ many `Subscription` through `SubscriptionCollaborator`.
- `Subscription` 1 → many `Invoice`.
- `User` 1 → many `Invoice` through the creator relation.
- `Invoice` 1 → many `CreditNote`.
- `Invoice` 1 → many `InvoiceHistory`.
- `Invoice` 1 → many `InvoiceNote`.
- `Invoice` 1 → many `AlertDismissal`.
- `User` 1 → many `CreditNote`, `InvoiceHistory`, `InvoiceNote`, and `AlertDismissal` through their actor/author relations.

## Database constraints vs application rules

### Enforced by PostgreSQL through Prisma schema

- Primary keys and foreign keys.
- Unique user email.
- Unique invoice number.
- Unique invoice period per subscription.
- Unique collaborator membership per subscription/user pair.
- Unique alert dismissal per invoice/due-date pair.
- Enum values for roles, cycles, invoice statuses and history event types.
- Decimal precision/scale for subscription and invoice/credit-note amounts.
- Delete restrictions on financially significant records and cascading deletion for collaborator memberships.

### Enforced by application code

- Only Admins can issue, mark Paid, void, create credit notes, manage collaborators, archive/restore subscriptions, and dismiss alerts.
- Account Managers can act only on subscriptions they own or collaborate on.
- Valid invoice state transitions and state-dependent editability.
- Void reason validation.
- Credit-note total cannot exceed the remaining invoice amount.
- Billing period start must not be after billing period end.
- Archived subscriptions cannot receive newly generated invoices.
- Overdue status is derived from `ISSUED` plus due date before the current date; it is not a separate persisted invoice status.
- Bulk-generation result classification and current-period rules.

The database protects structural invariants; the API enforces workflow and authorization rules.

## Denormalisation and trade-offs

- `InvoiceHistory.description` and optional `metadata` retain an event-time explanation/context so the audit trail does not need to reconstruct every past action from current invoice fields.
- `AlertDismissal.dismissedDueDate` stores the due-date value that was dismissed, rather than only a boolean on Invoice. This is required for alert reappearance after a due-date change.
- The invoice itself references its Subscription instead of copying customer/plan/owner fields into every invoice. This reduces duplication, but the detail view currently needs to resolve subscription fields correctly; a future design could add immutable invoice-time customer/plan snapshots if historical presentation must survive subscription edits.

## What would become a bottleneck at 100x the data?

1. Dashboard aggregation and eight-week revenue grouping may need pre-aggregation or carefully tuned SQL and indexes.
2. Case-insensitive substring search across customer name/email may need PostgreSQL trigram indexes or a dedicated search strategy; ordinary B-tree indexes may not accelerate arbitrary contains searches.
3. Invoice history and notes can grow without bound; pagination and retention/export strategy would become important.
4. Bulk generation should be chunked and run as a background job with progress tracking rather than one synchronous HTTP request.
5. Connection-pool sizing and query plans would need review under concurrent users.
6. The current API page-size cap limits response size, but high-cardinality filters and sort combinations should be benchmarked with production-like data.
