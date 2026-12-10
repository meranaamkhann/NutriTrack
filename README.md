# NutriTrack

A calorie and nutrition tracker: daily diary, food database, recipes, weight and progress tracking, calorie targets calculated from your profile, optional AI quick-add, data export.

**Stack:** React 19 + Vite + Tailwind + TanStack Query (frontend) · Express + TypeScript + Drizzle ORM + PostgreSQL (backend) · Vitest + Supertest (tests).

## Run it

```bash
# 1. Backend
cd backend
cp .env.example .env            # set JWT_ACCESS_SECRET: openssl rand -hex 32
docker compose up -d            # Postgres on port 5433 (or point DATABASE_URL at your own)
npm install
npm run db:migrate
npm run db:seed                 # ~65 starter foods everyone can search; safe to re-run
npm run dev                     # http://localhost:4000

# 2. Frontend (separate terminal)
cd frontend
npm install
npm run dev                     # http://localhost:5173, proxies /api to :4000
```

`NODE_ENV=development` (set in `.env.example`) turns on the local conveniences below. If `NODE_ENV` is missing the server assumes **production**, which refuses to start without real SMTP settings and a real `JWT_ACCESS_SECRET`.

With no SMTP configured, verification and reset emails are printed in the backend console with a working link. In development the API also returns `devOnlyVerifyToken` from register and change-email so you can click through without email. Real email, the AI parser (`ANTHROPIC_API_KEY`) and a Redis-backed rate-limit store are all switched on in `backend/.env`; see `.env.example`.

**Making an admin:** there is deliberately no endpoint for it. Run
`UPDATE users SET role = 'ADMIN' WHERE email = '...';`

## Tests

```bash
cd backend  && npm test        # 124 tests against a real Postgres (database nutritrack_test)
cd frontend && npm test        # 93 tests
cd frontend && npm run lint && npx tsc -b
cd e2e      && npx playwright test   # 7 browser journeys (needs the backend built and an e2e database; see e2e/playwright.config.ts)
```

## How it's built

- **Ownership checks live in the service layer**, not only in controllers or the UI.
- **History is never rewritten.** Food and recipe logs snapshot their nutrition when written, and calorie goals are appended to `goals_history`. Editing a food or a recipe changes future logs only.
- **Duplicate submissions are stopped by the database** (unique `(user, idempotency key)`), not by a check-then-insert.
- **Sessions:** short-lived access token held in memory; a rotating, hashed, HttpOnly refresh cookie. Rotation is transactional with a 10-second grace window for the harmless case of two tabs refreshing at once; replaying a token after that revokes the whole session.
- **No account enumeration:** register, login, lockout, resend-verification and password-reset answer the same way for known and unknown emails.
- **Input handling:** every route validates with Zod, which strips unknown fields. Body-parser and Postgres range errors become 4xx, not 500.
- **Why Drizzle, not Prisma:** pure npm, no engine binary download, so migrations and tests run anywhere.

## Deploying

Follow **[docs/DEPLOY.md](docs/DEPLOY.md)**: a step-by-step guide from an empty server to a live HTTPS site with working email, daily backups, a tested restore, error alerts and the food database import. The short version:

```bash
cp .env.example .env     # domain, passwords, SMTP, new JWT secret (see the guide)
docker compose -f docker-compose.prod.yml up -d --build
```

Two settings must match your setup or sign-in quietly breaks: `COOKIE_PATH` (`/api/auth` by default) and `TRUST_PROXY` (`2` in the supplied compose file: Caddy, then nginx).

## Changelog

**Daily-use release** (this version)
- Logging takes one tap: each meal shows the foods you log most for it, with the amount you used last time (new people see common choices instead). Undo is on the confirmation.
- The diary knows the time of day: the meal that fits now is marked and carries the suggestions; the other meals stay quiet.
- Quick calories: log a number with no food behind it (shown as "Calories only"). The AI text feature is now called "Describe a meal" so the two don't share a name.
- A quiet streak line (days in a row, days logged this week) that never warns about losing it, one short factual note about the day when there is something to say (and nothing when there isn't; it never tells anyone to eat more), and a first-days checklist that only ticks what was really done and retires itself after three days of use.
- Food tiles in lists, so rows are recognisable at a glance.
- Tests: 124 backend, 93 frontend, 7 end-to-end.

**Go-live release**
- Fixed: `.env.example` pointed at Postgres port 5432 while the dev `docker-compose.yml` publishes it on 5433, so a machine with its own Postgres installed (common on Windows) failed with "password authentication failed". Both now say 5433. Database error messages no longer print query parameters (email addresses, password hashes) into the logs.
- New features: copy yesterday's meals (safe to press twice), water tracking, barcode lookup through Open Food Facts (typed, or with the camera where the browser supports it), an admin "Food review" screen, fiber on the nutrition label, "Verified" badges, an installable app with an offline notice, and search that ranks exact and short matches first.
- Food database: `npm run db:import-usda` imports USDA FoodData Central (per 100 g, safe to repeat). Imported foods are marked verified; barcode foods stay unverified until an admin checks them.
- Operations: automatic HTTPS (Caddy), a daily backup with retention, a tested restore and a restore drill, optional Sentry error alerts with all request data removed, the server refuses to start with invalid settings, starter foods are seeded on first boot.
- Dependencies: `zod` 4, `vitest` 5; production dependencies report 0 known vulnerabilities (four moderate advisories remain in `drizzle-kit`, a development-only migration generator).
- Tests: 118 backend, 62 frontend, 6 end-to-end browser journeys.
- Fixed while building this: backend settings that crashed the first sign-up (`ARGON2_TIME_COST=1`) are now rejected at startup; implausible calorie values (over 1,000 kcal per 100 g) are refused from barcode lookups and imports; the toast for "already copied" is neutral instead of red.

**Interface release**
- New design: pine-and-porcelain look with a left sidebar, serif figures, automatic dark mode with a manual switch (follows the system by default).
- Diary: week strip with a progress ring per day, a visible Goal − Food = Remaining equation, and a modal add-food sheet with search, a live nutrition label (calorie split from protein, carbs and fat), a stepper and serving shortcuts.
- Progress: 7/30/90-day ranges, summary figures, labelled axes and target lines. Weight: line chart with change and goal figures.
- Navigation: Profile, Daily targets and Security are their own pages in the sidebar; Settings holds only the account section (email, export, delete). Old `/settings?tab=…` links redirect. On phones the bottom bar has four tabs plus a More sheet.
- Fixed: the Progress bars never rendered at a visible height; serving sizes had no space before the unit.

**Launch-readiness release**
- Security: the refresh-token cookie was being written to the logs on every login and refresh; fixed. Cached account data is now cleared on logout and session expiry (it could be shown to the next person on the same browser). The refresh cookie is scoped to `/api/auth`, so it is actually sent back through the proxy (it was not, which would have signed everyone out on reload). Production now refuses to start with a placeholder secret or missing SMTP; `NODE_ENV` defaults to production; cookies are host-only by default; responses are `no-store`; older password-reset links are voided; updated dependencies (Express, qs, proxy-addr, drizzle-orm).
- Fixed: `GET /logs?date=YYYY-MM-DD` and the Weight and Progress pages showed the wrong day for users west of UTC; diary entries filed under "Other" were counted but invisible; duplicate-submit protection broke under newer Drizzle; admin verify returned success for a food that doesn't exist; export download after the access token expired; the verify-email link could be consumed twice; under-13 and impossible dates of birth were accepted outside setup.
- Added: edit and delete for your own foods; a recipe delete confirmation; Terms and Privacy pages and sign-up consent; a 404 page; self-hosted font (no third-party requests); `/ready` health check; CI workflow; Dockerfiles, nginx config and a production compose file; cleanup of expired sessions and 30-day-old AI request text; clearer messages for validation and rate-limit errors.


**Hardening release** (this version)
- Fixed: malformed or oversized JSON returned 500; `PUT /logs/:id` accepted far-future dates; huge portions overflowed to 500; duplicate AI accepts created duplicate logs; concurrent refresh requests could race; admin self-delete returned 500; CSV export ran formulas.
- Changed: changing your email now sends a link to the new address and switches only once it's opened (typos can't lock you out; old links can't verify the new address). Register no longer reveals whether an email is taken. Emails are sent in the background so timing doesn't leak. Calorie targets start at 1,200 kcal, and weight-loss targets are only calculated for adults.
- Added: starter food database (`npm run db:seed`); edit recipes; the CSV export now includes recipe entries; export token travels in an `X-Export-Token` header; request ids in logs match the `x-request-id` response header; audit log is newest-first and paged; per-user rate limiting for signed-in users.
- Cleanup: removed committed `.env`, `node_modules` and stray folders; added `.gitignore`; the redesign is now applied (see `docs/FRONTEND-REDESIGN.md`); removed the unused `AI_PROVIDER_API_KEY` setting.

## What is still unverified

Be clear-eyed about these before promoting the app:

- **Docker images have never been built or run** in the environment these files were prepared in (no Docker was available there). The Dockerfiles, nginx config (syntax and live headers checked), compose file (syntax checked) and Caddy file are written to standard patterns but the first `docker compose up` on a real server is their first real test. Follow step 5 of `docs/DEPLOY.md` and expect to fix small things.
- **Real email, real HTTPS and a real domain** have not been exercised.
- **The Anthropic integration (Describe a meal)** and **Open Food Facts lookups** have never been run against the live services; the barcode logic is tested against simulated responses. The camera barcode scanner has not been tried on a real device.
- **USDA import** is tested against a small sample in the real file format, not against the full download.
- **Redis-backed rate limiting** has never been run against a real Redis.
- Browser checks were done in Chromium only. No load test, accessibility audit or third-party security test has been done.
- Not built: micronutrient tracking beyond fiber, reminders or push notifications, two-factor sign-in, and working offline (the app shell loads offline; saving needs a connection).
- The Terms and Privacy pages are drafts that need a lawyer's review.

Starter-food nutrition values are typical reference figures; the USDA import is the authoritative source. Security details and open items are in `docs/SECURITY.md`.
