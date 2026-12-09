# BillFlow — Subscription Billing Management

BillFlow is a role-based subscription billing application built for a small B2B software business. It manages customer subscriptions, invoice creation and lifecycle transitions, receivables, immutable invoice history, and overdue alerts.

> **Project status:** Core functionality has been implemented and is being manually verified. Production hosting and the final submission checklist are still pending. Do not treat the application as deployed until the live URL has been tested.

## Features

- **Role-based access:** Billing Admin and Account Manager roles, with authorization enforced by the Express API.
- **Subscription management:** Create, edit, archive, restore, assign an owner, and manage collaborators.
- **Invoice management:** Create Draft invoices, issue them, mark them Paid, or void Draft/Issued invoices with a reason.
- **Credit notes:** Create credit notes against Paid invoices without mutating the original invoice; reject credits above the remaining invoice balance.
- **Invoice discovery:** Server-side customer/email search, status/overdue/owner filters, sorting, pagination, and total counts.
- **Bulk billing:** Admin-only current-period invoice generation with generated/skipped/failed results.
- **Receivables export:** CSV export of issued receivables.
- **Dashboard:** Billing metrics, status/plan breakdowns, and an eight-week collected-revenue chart.
- **Audit trail:** Invoice history, notes, and credit-note events are stored separately from the invoice and shown in the timeline.
- **Overdue alerts:** Alerts for overdue Issued invoices, navigation badge, and Admin dismissal.

## Technology

| Layer | Technology |
|---|---|
| Frontend | React 19, Vite, React Router, Axios |
| UI | Tailwind CSS, custom CSS, Lucide React |
| Charts | Recharts |
| Backend | Node.js, Express |
| Validation | Zod |
| Database | PostgreSQL |
| ORM | Prisma 6 |
| Authentication | bcryptjs, JWT in an HTTP-only cookie |
| Security middleware | Helmet, CORS, cookie-parser, express-rate-limit |

## Repository layout

```text
BillFlow/
├── client/                 # React + Vite frontend
│   └── src/
│       ├── components/
│       ├── context/
│       ├── pages/
│       └── services/
├── server/                 # Express API
│   ├── prisma/
│   │   ├── migrations/
│   │   ├── schema.prisma
│   │   └── seed.js
│   └── src/
│       ├── config/
│       ├── controllers/
│       ├── middleware/
│       └── routes/
├── docs/                   # Architecture, schema, decisions, plan, AI usage
└── SUBMISSION.md           # Reviewer-facing submission details
```

## Run locally

### Prerequisites

- Node.js (use a current LTS release)
- npm
- PostgreSQL database

### 1. Configure the backend

```bash
cd server
npm install
```

Create `server/.env` using `server/.env.example` and provide your PostgreSQL connection strings and a strong JWT secret.

Apply migrations and seed the demo accounts:

```bash
npx prisma generate
npx prisma migrate deploy
npm run db:seed
```

Start the API:

```bash
npm run dev
```

The API listens on `http://localhost:5000` by default. Health check: `GET http://localhost:5000/api/health`.

### 2. Configure the frontend

In another terminal:

```bash
cd client
npm install
```

Create `client/.env` from `client/.env.example`. The frontend API client must read `VITE_API_URL` (see `docs/deployment.md`) rather than using a hard-coded localhost URL before deploying.

Start Vite:

```bash
npm run dev
```

Open the local URL printed by Vite (normally `http://localhost:5173`).

### 3. Demo accounts

The seed script creates these demo accounts:

| Role | Email | Password |
|---|---|---|
| Billing Admin | `admin@billflow.demo` | `Admin@12345` |
| Account Manager — Alex Morgan | `alex@billflow.demo` | `Alex@12345` |
| Account Manager — Sarah Chen | `sarah@billflow.demo` | `Sarah@12345` |

These are demo-only credentials. Change them before using any non-demo environment, and only publish them if the deployed database is intentionally seeded for reviewer access.

## Environment variables

Backend (`server/.env`):

| Variable | Purpose |
|---|---|
| `PORT` | API port (defaults to 5000) |
| `NODE_ENV` | Runtime mode |
| `DATABASE_URL` | PostgreSQL application connection string |
| `DIRECT_URL` | Direct PostgreSQL connection used by Prisma CLI/configuration |
| `JWT_SECRET` | Secret used to sign session JWTs |
| `CLIENT_URL` | Allowed frontend origin for credentialed CORS |

Frontend (`client/.env`):

| Variable | Purpose |
|---|---|
| `VITE_API_URL` | Public backend API base URL, including `/api` |

Never commit `.env` files, database credentials, JWT secrets, or provider tokens.

## API overview

The API is mounted under `/api`. Main resource groups include:

- `/auth` — login, logout, current user
- `/subscriptions` — subscription CRUD, archive/restore, collaborators, account-manager list
- `/invoices` — invoice CRUD, lifecycle actions, notes, credit notes, history
- `/billing` — bulk invoice generation and receivables CSV export
- `/dashboard` — dashboard metrics and chart data
- `/alerts` — overdue alerts and Admin dismissal

See `docs/architecture.md` for the request flow and `docs/schema.md` for the data model.

## Verification notes

The following flows have been manually exercised in the local application during development: frontend production build; invoice search and status/owner/overdue filters; amount sorting; Draft editing; Draft-to-Issued-to-Paid transitions; Issued due-date editing; invoice notes and history; credit-note creation and over-credit rejection; overdue alert creation and dismissal.

This is a record of manual checks, not an automated test-suite claim. Remaining checks include alert reappearance after a due-date change, full Account Manager UI/API regression, archive/restore, bulk-generation edge cases, CSV contents, and production deployment verification.

## Documentation

- [Architecture](docs/architecture.md)
- [Database schema](docs/schema.md)
- [Implementation plan](docs/plan.md)
- [Technical decisions](docs/decisions.md)
- [AI prompts and corrections](docs/ai-prompts.md)
- [Deployment checklist](docs/deployment.md)
- [Submission details](SUBMISSION.md)
