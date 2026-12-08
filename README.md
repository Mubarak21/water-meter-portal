# Water Meter Portal

A web portal for a prepaid water utility. Staff can see every smart meter, spot leaks, offline devices and low balances, see daily consumption, and add credit to a meter.

- **Backend:** Node.js, TypeScript, Fastify, PostgreSQL (plain SQL through `pg`, no ORM)
- **Frontend:** React, TypeScript, Vite, TanStack Query, Recharts
- **Run everything:** `docker compose up --build`

## Quick start

You need [Docker](https://docs.docker.com/get-docker/) with Compose.

```bash
git clone <this repository>
cd water-meter-portal
cp .env.example .env        # optional: compose has working defaults without it
docker compose up --build
```

When the build finishes, open:

- **The portal:** http://localhost:8080
- **The API:** http://localhost:3000 (try http://localhost:3000/health)

On first start the API container applies the database migrations and fills an empty database with demo data: 24 meters with 14 days of hourly readings. Starting again keeps your data. To wipe everything and start fresh: `docker compose down -v`.

The demo data contains one case of each problem, so every screen has something to show:

| Meter | Situation |
| --- | --- |
| WM-0003, WM-0011 | Leak: water used every hour overnight, three nights in a row |
| WM-0007 | Offline: last reading about 30 hours ago |
| WM-0015 | Low balance: about TZS 2,500 left |

## Run without Docker (for development)

You need Node.js 22 and PostgreSQL 16. The easiest database is the one from compose.

```bash
cp .env.example .env
docker compose up -d db                 # PostgreSQL only
cd backend
npm install
npm run migrate:up                      # create the tables
npm run seed                            # demo data (wipes existing data)
npm run dev                             # API on http://localhost:3000
```

In a second terminal:

```bash
cd frontend
npm install
npm run dev                             # portal on http://localhost:5173
```

The dev server forwards `/api` to the API, so no CORS setup is needed.

## Tests

```bash
cd backend
npm test
```

The tests use a separate database named `<POSTGRES_DB>_test`, which is created and migrated automatically; your development data is never touched. They cover consumption queries, reading validation and duplicates, top-ups and balances, the meter list, and alerts.

## Configuration

All settings live in `.env` (see `.env.example`). Nothing secret is committed.

| Variable | Default | Meaning |
| --- | --- | --- |
| `PRICE_PER_LITRE_TZS` | 2 | Price used to turn litres into money |
| `LOW_BALANCE_THRESHOLD_TZS` | 5000 | A balance below this is "low" (exactly 5,000 is fine) |
| `OFFLINE_AFTER_HOURS` | 24 | No reading for this long means "offline" |
| `APP_TIMEZONE` | Africa/Dar_es_Salaam | Defines "a day" and "night" |
| `POSTGRES_*`, `DATABASE_URL`, `PORT` | see file | Database and server settings |

## API

Errors always look like `{ "error": { "code": "...", "message": "...", "details": ... } }`.

| Method and path | Purpose |
| --- | --- |
| `GET /health` | Is the API up? |
| `GET /api/meters?search=&status=&page=&pageSize=` | Paged list. `search` matches serial number or customer name; `status` is `ok`, `low_balance`, `offline` or `leak` |
| `GET /api/meters/:id` | One meter with balance, status and alert reasons |
| `GET /api/meters/:id/consumption?from=YYYY-MM-DD&to=YYYY-MM-DD` | Litres per local day, including days with no use (max 92 days) |
| `POST /api/meters/:id/readings` | Record `{ "recorded_at": "<ISO time with offset>", "litres_total": 123.4 }` |
| `POST /api/meters/:id/topups` | Add credit `{ "amount_tzs": 10000 }`; returns the new balance |
| `GET /api/alerts` | Meters with at least one alert, with all reasons |

Status codes: `400` the request is malformed or invalid, `404` unknown meter, `409` conflicts with stored data (same timestamp, different value), `422` breaks a data rule (reading lower than the previous one, or in the future).

## Design decisions

**Balance is calculated, not stored.** Balance = all top-ups − (latest reading − first reading) × price per litre. There is no balance column to drift out of sync with the readings, and a corrected reading fixes the balance automatically. The cost is a little more work per read, which is small with the indexes below.

**Consumption is calculated in SQL.** Each reading is a cumulative total, so usage is the difference from the previous reading (`LAG`). Usage is assigned to the local day in which the hour started, and `generate_series` fills days with no use with zero, so charts have no gaps. All of this runs in the database, not in Node.

**Status rules, in order of precedence.** A meter is `offline` if it has no reading for `OFFLINE_AFTER_HOURS`, otherwise `leak` if every hourly reading between 00:00 and 05:00 showed water use on each of the last three completed nights, otherwise `low_balance` below the threshold, otherwise `ok`. A meter that matches several rules shows the highest-priority status and lists every reason it matches. A night counts as completed once local 05:00 has passed.

**Readings are validated and safe to resend.** A reading is rejected if it is malformed, in the future (more than 5 minutes ahead), or lower than the previous reading. Sending the same timestamp with the same value again is accepted and changes nothing (devices retry), while the same timestamp with a different value is a conflict. Each write runs in a transaction that locks the meter row, so two simultaneous requests cannot both pass the checks.

**Top-ups are a transaction too.** The response includes the new balance and the updated meter, so the portal updates the screen without a reload. Amounts must be whole shillings, above 0 and at most 10,000,000.

**Migrations are plain SQL files** run by `node-pg-migrate`, each with an up and a down section, so the schema is reviewable and repeatable. The database enforces its own rules as well (unique `(meter_id, recorded_at)`, no negative readings, positive top-ups).

**The portal keeps its state in the URL.** Search, status filter and page are in the address bar, so refresh and the back button work, and a link can be shared.

## Trade-offs

- **No login.** The brief did not ask for one. Anyone who can reach the API can add credit. A real deployment needs authentication, roles and an audit trail before it is used.
- **Demo seed is random but fixed.** The data comes from a seeded generator, so the same shape appears every run, but "now" moves, so exact balances change with the time you seed.
- **The alert sentences in the portal repeat the default thresholds.** If the thresholds in `.env` change, the sentences on the Alerts page need updating too. A better version would have the API send the thresholds.
- **Status is computed on request, not cached.** That keeps it always correct, and is fast at this size.
- **Pagination uses page numbers.** Simple and fine at this size; very large lists would be better with cursor-based paging.
- **Browser test coverage is manual.** The API has automated tests; the screens were checked by hand.

## What I would improve next

- Authentication, roles and an audit log of top-ups.
- Automated browser tests for the main flows.
- Idempotency keys on top-ups so a retried request cannot add credit twice.
- Return the alert thresholds from the API so the portal never drifts from the rules.
- Precompute alert status in a materialized view or summary table if the number of meters grows a lot.
- A reading import endpoint that accepts batches.
- Continuous integration that runs the type checks and tests on every push.

## Scaling note: 100,000 meters

Readings are the part that grows: 100,000 meters sending hourly is about 2.4 million rows a day. What I would do, in order: keep the `(meter_id, recorded_at)` index and partition `readings` by month so old data is cheap to archive; compute each meter's latest reading and alert status in a summary table updated when a reading arrives, instead of scanning on every list request; switch the list to cursor-based paging; add a read replica for the portal's queries; and accept readings in batches through a queue so a burst of devices does not slow the portal. For pure time-series volume, TimescaleDB (a PostgreSQL extension) is a natural next step without changing the data model.

## AI tools used

- **Claude (Anthropic)** helped me plan the project: breaking the brief into steps, deciding the order of work and the commit plan, and thinking through design trade-offs such as calculating the balance from readings and top-ups instead of storing it.
- **An AI agent in Cursor** wrote the code with me: the backend, database migrations, seed script, tests, React frontend and Docker setup. I directed it step by step, one piece at a time.

I did not accept the output blindly. I ran the project myself, ran the tests, checked the API and each screen in the browser, and built the Docker setup from a fresh clone. I read the code and can explain the main parts, including the design decisions above.