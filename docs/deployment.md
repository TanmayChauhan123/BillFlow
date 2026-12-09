# Deployment checklist

Deployment is not complete until the public frontend, API and database work together from a fresh browser session.

## Current frontend configuration requirement

The current Axios client in `client/src/services/api.js` uses a hard-coded local API URL (`http://localhost:5000/api`). This must be changed before production deployment so the deployed frontend calls the public backend.

Recommended configuration:

```js
import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:5000/api",
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
});

export default api;
```

Set `VITE_API_URL` to the backend's public API base URL, including `/api`, in the frontend hosting dashboard. Rebuild/redeploy after changing it.

## Backend environment

Set these variables in the backend hosting dashboard:

- `PORT` — supplied by the host when applicable.
- `NODE_ENV=production`
- `DATABASE_URL` — PostgreSQL application connection string.
- `DIRECT_URL` — direct PostgreSQL connection string for Prisma migrations.
- `JWT_SECRET` — long, random, private secret.
- `CLIENT_URL` — exact deployed frontend origin, without a trailing API path.

Use HTTPS hosting. Because authentication uses an HTTP-only cookie with `secure` enabled in production, verify that the frontend and backend cookie/CORS configuration works across the selected hostnames. If frontend and backend are on different sites, review cookie `SameSite` and CORS behavior; do not weaken cookie security without understanding the deployment topology.

## Recommended deployment order

1. Provision PostgreSQL and obtain the application and direct connection strings.
2. Deploy the Express backend with its environment variables.
3. Run Prisma migrations against the production database.
4. Seed only the intended demo accounts and demo records.
5. Deploy the Vite frontend with `VITE_API_URL` pointing to the backend.
6. Set backend `CLIENT_URL` to the deployed frontend origin.
7. Test `/api/health`, login, logout, protected routes, invoice APIs, CSV download and cookies in a fresh browser session.

The assignment allows any free hosting combination. A managed PostgreSQL provider, a Node host for Express and a static host for Vite are one possible arrangement.

## Security checks before pushing or deploying

- Ensure `.env` is not tracked by Git. `.gitignore` does not remove a file that is already tracked.
- Run `git ls-files server/.env` and `git status --short`.
- If `server/.env` was ever committed, remove it from tracking and rotate the database password and JWT secret before deployment.
- Never include the supplied project ZIP in the public repository; it contains `node_modules` and a `server/.env`.
- Keep `node_modules`, `dist`, local logs and build artifacts out of Git.
- Use new production secrets, not development secrets.
- Confirm demo credentials are intentionally seeded and are not privileged outside the demo environment.

## Free-tier behavior

If the selected host sleeps when idle, record the cold-start behavior in `SUBMISSION.md`. A slow first request should be explained to the reviewer, but the application must still become usable.

## Deployment status

- [ ] Database provisioned
- [ ] Backend deployed
- [ ] Prisma migrations applied
- [ ] Demo data seeded
- [ ] Frontend API URL switched to environment variable
- [ ] Frontend deployed
- [ ] CORS and cookie login verified in production
- [ ] Live URL tested from a fresh browser
- [ ] URLs added to `SUBMISSION.md`
