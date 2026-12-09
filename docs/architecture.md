# Architecture

## System overview

BillFlow is a browser-based React single-page application backed by an Express REST API and a PostgreSQL database accessed through Prisma.

```text
Browser
  React 19 + Vite
       |
       | Axios / JSON / credentialed requests
       | HTTP-only billflow_token cookie
       v
Express API (Node.js)
  ├── Authentication middleware (JWT verification)
  ├── Role/ownership authorization
  ├── Zod request validation
  ├── Controllers (billing, subscriptions, invoices, dashboard, alerts)
  └── Prisma Client
       |
       v
PostgreSQL
```

## Moving pieces

### Frontend

- React 19 and Vite provide the SPA and development/build tooling.
- React Router handles page navigation and protected routes.
- `AuthContext` loads the current user and exposes login/logout state.
- Axios sends API requests with `withCredentials: true` so the browser includes the authentication cookie.
- Recharts renders dashboard charts.
- `react-hot-toast`, Lucide icons, Tailwind CSS and custom CSS support feedback and presentation.

### Backend

- Express exposes JSON endpoints under `/api`.
- Helmet adds security-related HTTP headers.
- CORS is configured for the frontend origin and credentials.
- `cookie-parser` reads the authentication cookie.
- `express-rate-limit` limits API request volume.
- Zod validates request payloads before controller operations.
- Authentication middleware verifies the JWT and loads the user from PostgreSQL.
- Authorization checks role, subscription ownership and collaborator membership on the server.
- Controllers use Prisma Client for database reads and writes.

### Database

PostgreSQL stores users, subscriptions, collaborators, invoices, credit notes, invoice history, invoice notes and alert dismissals. Prisma schema and migrations define the data model.

## Where each piece runs

- During development, Vite runs the frontend locally (normally port 5173).
- The Express API runs as a separate Node.js process (normally port 5000).
- PostgreSQL runs in a local or managed database service.
- In production, the frontend, API and database are deployed as separate services. Their public origins and credentials are configured through environment variables.

The production providers and URLs are intentionally left blank until deployment is completed.

## Authentication and authorization

1. The user submits email and password to the login endpoint.
2. The server validates the input and compares the submitted password with the stored bcrypt hash.
3. The server signs a JWT containing the user ID and sets it in the `billflow_token` HTTP-only cookie.
4. Subsequent protected requests include the cookie.
5. Authentication middleware verifies the JWT, loads the current user and attaches the user record to the request.
6. Route middleware and controller-level checks enforce role and subscription access.

Account Managers are scoped to subscriptions they own or collaborate on. Billing Admin privileges are checked on the server; hiding a button in React is not treated as authorization.

## Representative request path: issue an invoice

1. An authenticated Billing Admin opens an invoice detail page in React.
2. The user clicks **Issue Invoice**.
3. The frontend sends the lifecycle request to the invoice API using Axios with credentials.
4. Express authentication middleware verifies the session cookie and loads the user.
5. The route's role middleware checks that the user is a Billing Admin.
6. The invoice controller loads the invoice, validates its current state, and rejects illegal transitions.
7. A database transaction updates the invoice status and inserts an immutable `InvoiceHistory` event with the actor and status transition.
8. The API returns the updated invoice.
9. React refreshes the detail view and displays the new status and history entry.

## Data integrity approach

- Monetary values use PostgreSQL `Decimal(12,2)` rather than floating-point columns.
- Invoice number and subscription billing-period uniqueness are enforced by database unique constraints.
- Collaborator membership uses a join table with a unique `(subscriptionId, userId)` constraint.
- Invoice state transitions, role restrictions, ownership checks, date-range checks and credit-note balance checks are validated in application code and protected by transactional writes where multiple records must change together.
- History, notes, credit notes and alert dismissals are separate records; the original paid invoice is not rewritten to represent a correction.

## What was deliberately not built

- No customer-facing self-service portal.
- No payment gateway or automatic card/bank collection.
- No outbound email delivery for invoices or overdue reminders.
- No tax engine, multi-currency conversion, proration or usage-based billing.
- No background job scheduler; bulk generation is initiated by an Admin action.
- No separate microservices; the project uses one Express API to keep the implementation proportionate to the assignment.

These are scope decisions, not claims that the features are supported.
