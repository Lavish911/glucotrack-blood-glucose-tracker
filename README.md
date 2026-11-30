# GlucoTrack — Blood Glucose Tracker

> **Track your readings. Understand your trends. Stay informed.**

GlucoTrack is a full-stack web application for logging and reviewing daily blood glucose readings across four meal-time slots, browsing historical records, and reviewing daily and monthly summary reports alongside an interactive trend chart.

Built for the **Kenpath Careers Junior Full Stack Developer — JavaScript & AI** assignment.

> [!NOTE]
> GlucoTrack is a personal **tracking and reporting** tool only. It calculates descriptive statistics (counts, averages, minimums, and maximums) from recorded readings and does **not** set medical targets, interpret clinical ranges, diagnose conditions, or recommend treatment.

![Stack](https://img.shields.io/badge/Stack-React%2019%20%7C%20Express%205%20%7C%20Prisma%206%20%7C%20PostgreSQL-1F3D2B)
![Charts](https://img.shields.io/badge/Charts-Recharts%203-2E6F40)
![Tests](https://img.shields.io/badge/Backend%20Tests-7%20Suites%20%7C%2078%20Passing-1F3D2B)
![Deployment](https://img.shields.io/badge/Deployed-Vercel%20%2B%20Neon-0F172A)

- **Live Frontend:** https://sweety-blood-glucose-tracker-one.vercel.app
- **Live Backend API:** https://sweety-api.vercel.app
- **GitHub Repository:** https://github.com/Lavish911/glucotrack-blood-glucose-tracker
- **Demo Account:** `demo@sweety.local` / `SweetyDemo2026!` *(shared public workspace — see [Demo account](#demo-account))*

---

## Visual preview

![GlucoTrack dashboard overview and monthly Recharts trend chart](docs/screenshots/dashboard-overview-and-chart-desktop.png)

*GlucoTrack desktop dashboard showing today's summary cards, 4-slot completion bar, monthly comparison cards, and the Recharts month-to-date trend chart.*

---

## Quick navigation

- [Features](#features)
- [Screenshots and walkthrough](#screenshots-and-walkthrough)
- [Tech stack](#tech-stack)
- [Architecture](#architecture)
- [How report dates behave](#how-report-dates-behave)
- [Getting started](#getting-started)
- [Environment variables](#environment-variables)
- [Demo account](#demo-account)
- [API documentation](#api-documentation)
- [Testing](#testing)
- [Project structure](#project-structure)
- [Notes and future improvements](#notes-and-future-improvements)

---

## Features

- **JWT authentication:** Registration, login, and session verification (`GET /api/auth/me`) backed by `bcryptjs` password hashing and Bearer JWTs.
- **Four daily reading slots:** Enforces one reading per user per calendar date and slot (`Morning`, `After Breakfast`, `After Lunch`, `After Dinner`), storing whole-number glucose values between `40` and `600 mg/dL`.
- **Daily progress and overview:** Shows readings logged for the selected report date alongside daily count, average, minimum, maximum, and per-slot completion status.
- **Historical report date selection:** Switch the dashboard **Report date** picker to any past calendar date (future dates are blocked) to inspect that day's readings, the corresponding month-to-date slice, and the calendar month before it, or click **Today** to return immediately.
- **Month-to-date Recharts trend chart:** Plots individual slot measurements over the selected calendar month through the selected report date, distinguishing all four slots cleanly with separate series/markers, leaving missing days blank without fabricating points, and displaying `date`, `slot`, and `mg/dL` in hover tooltips.
- **Readings history & CRUD modals:** Filter the full history by `All`, `By date`, or `By month`, and create, edit, or delete readings cleanly with confirmation prompts and database-backed validation.
- **Responsive layout:** Adapts across desktop and narrow viewports (`375px` mobile verified without horizontal overflow).

---

## Screenshots and walkthrough

All visual assets below capture the updated GlucoTrack UI.

| View | Preview |
| --- | --- |
| GlucoTrack sign-in screen | [![GlucoTrack sign-in page](docs/screenshots/login-desktop.png)](docs/screenshots/login-desktop.png) |
| Interactive trend chart & tooltip | [![GlucoTrack trend chart tooltip on 15 Nov 2026](docs/screenshots/dashboard-trend-tooltip-desktop.png)](docs/screenshots/dashboard-trend-tooltip-desktop.png) |
| Historical report date (`15 Nov 2026`) | [![GlucoTrack historical report date view with Today reset](docs/screenshots/dashboard-historical-date-desktop.png)](docs/screenshots/dashboard-historical-date-desktop.png) |
| Reading management & filters | [![GlucoTrack readings page with date and month filters](docs/screenshots/readings-history-desktop.png)](docs/screenshots/readings-history-desktop.png) |
| Add reading modal | [![GlucoTrack add reading modal defaulting to today's date](docs/screenshots/add-reading-modal-desktop.png)](docs/screenshots/add-reading-modal-desktop.png) |
| Edit reading modal | [![GlucoTrack edit reading modal](docs/screenshots/edit-reading-modal-desktop.png)](docs/screenshots/edit-reading-modal-desktop.png) |
| Mobile dashboard (`375px`) | [![GlucoTrack mobile dashboard layout at 375px](docs/screenshots/dashboard-mobile.png)](docs/screenshots/dashboard-mobile.png) |

**End-to-end walkthrough video:** [`docs/demo/glucotrack-demo-walkthrough.webm`](docs/demo/glucotrack-demo-walkthrough.webm) *(2m 19s silent visual walkthrough, ~9.9 MiB — covers demo login, GlucoTrack dashboard summaries, interactive trend chart, historical date selection and `Today` reset, `/readings` management & filters, add/edit/delete CRUD flow, and mobile responsiveness).*

---

## Tech stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, Vite 6, Tailwind CSS v4, React Router v7, Axios, Recharts 3 |
| Backend | Node.js, Express 5, JSON Web Tokens (`jsonwebtoken`), `bcryptjs` |
| Database & ORM | PostgreSQL (Neon in production, Docker Postgres locally), Prisma 6 |
| Backend Testing | Jest 30, Supertest 7 |
| Hosting | Vercel (static SPA rewrite for `client`, Express API for `server`) |

---

## Architecture

```mermaid
flowchart LR
  User["Browser (React 19 SPA on Vercel)"] -->|"HTTPS + Bearer JWT"| API["Express 5 API (Vercel Serverless)"]
  API -->|"Auth & Validation"| Services["Services (Auth / Readings / Reports)"]
  Services -->|"Prisma ORM"| DB["PostgreSQL (Neon)"]
  API -->|"Daily & Monthly Aggregations"| User
  User -->|"Renders Readings"| Chart["Recharts Trend Chart"]
```

Both frontend date formatting and backend date validation operate on explicit `YYYY-MM-DD` calendar strings resolved against the configured application timezone (`Asia/Kolkata` by default), rather than truncating UTC ISO timestamps, preventing off-by-one day shifts around midnight.

---

## How report dates behave

GlucoTrack decouples **viewing historical reports** from **logging a new reading**:

Suppose today in `APP_TIMEZONE` (`Asia/Kolkata`) is **30 November 2026**, and you set the dashboard **Report date** picker to **15 November 2026** (`2026-11-15`):

1. **Daily overview & readings list** display only readings from `2026-11-15` (headed *"Daily overview"* instead of *"Today's overview"*).
2. **Month-to-date summary & Recharts trend chart** include only readings from `2026-11-01` through `2026-11-15` (readings recorded between 16–30 November are excluded while viewing 15 November).
3. **Previous-month summary** covers the entire prior calendar month: `2026-10-01` through `2026-10-31`.
4. **Resetting to today:** Clicking **Today** sets the report date back to `2026-11-30` across all three report panels and the chart.
5. **Future dates blocked:** Both the browser date input (`max` set to today) and the backend report/reading validators reject future dates.
6. **Add reading form stays on today:** Opening **+ Log reading** always defaults the Date field to today's date (`2026-11-30`), even while inspecting `2026-11-15` on the dashboard, so routine entries aren't accidentally backdated.

---

## Getting started

### Prerequisites

- **Node.js** (v20+ recommended) and **npm**
- **Docker** (for the included PostgreSQL service) or a local **PostgreSQL** instance

### 1. Clone the repository

```bash
git clone https://github.com/Lavish911/glucotrack-blood-glucose-tracker.git
cd glucotrack-blood-glucose-tracker
```

### 2. Start PostgreSQL (Docker option)

Set a local database password and launch PostgreSQL 16 with `docker-compose.yml`:

```bash
# PowerShell example:
$env:POSTGRES_PASSWORD="choose_a_local_password"
docker compose up -d
```

*(If you prefer a local Postgres installation or Neon database instead of Docker, skip this step and set `DATABASE_URL` directly in `server/.env`.)*

### 3. Configure and start the backend (`server`)

```bash
cd server
npm install
cp .env.example .env
```

Edit `server/.env` to set your real `DATABASE_URL` and replace the placeholder `JWT_SECRET` (the server refuses to boot if `JWT_SECRET` is missing or left as `your_jwt_secret_here`).

Run migrations, generate the Prisma client, optionally seed the demo account, verify DB connectivity, and start the dev server:

```bash
npm run prisma:migrate
npm run prisma:generate
npm run seed        # optional: adds demo@sweety.local and sample readings
npm run db:check    # optional: confirms PostgreSQL connectivity
npm run dev         # starts on http://localhost:5000
```

### 4. Configure and start the frontend (`client`)

In a second terminal from the repository root:

```bash
cd client
npm install
cp .env.example .env
npm run dev         # starts on http://localhost:5173
```

---

## Environment variables

Templates live at [`server/.env.example`](server/.env.example) and [`client/.env.example`](client/.env.example).

<details>
<summary>View backend and frontend environment variables</summary>

### Backend (`server/.env`)

| Variable | Default / Example | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | `postgresql://sweety_user:...@127.0.0.1:5432/sweety_db?schema=public` | PostgreSQL connection string used by Prisma |
| `PORT` | `5000` | HTTP server port (`1–65535`) |
| `APP_TIMEZONE` | `Asia/Kolkata` | Valid IANA timezone used to resolve "today" and block future dates |
| `JWT_SECRET` | *(required, non-placeholder)* | Signing key for auth tokens (`your_jwt_secret_here` is rejected) |
| `JWT_EXPIRES_IN` | `7d` | Token lifetime expression accepted by `jsonwebtoken` |
| `CLIENT_URL` | `http://localhost:5173` | Allowed CORS origin (`http` or `https` URL) |

### Frontend (`client/.env`)

| Variable | Default / Example | Purpose |
| --- | --- | --- |
| `VITE_API_URL` | `http://localhost:5000/api` | Base URL for backend API requests |
| `VITE_APP_TIMEZONE` | `Asia/Kolkata` | Valid IANA timezone matching the backend for date pickers and labels |

</details>

---

## Demo account

You can sign in immediately on the live site (or after running `npm run seed` locally):

- **Email:** `demo@sweety.local`
- **Password:** `SweetyDemo2026!`

> [!IMPORTANT]
> The hosted demo credentials (`demo@sweety.local` / `SweetyDemo2026!`) are retained from the original project setup and point to a shared public demo workspace seeded with sample readings. Anyone using those credentials can add, edit, or delete readings inside that account. Register a personal account on `/register` if you want an isolated workspace.

---

## API documentation

All endpoints sit under `/api`. Protected endpoints require `Authorization: Bearer <token>`. Validation and operational errors return:

```json
{
  "success": false,
  "error": {
    "message": "Descriptive error message"
  }
}
```

<details>
<summary>View all API endpoints, query parameters, and response shapes</summary>

### Health

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Liveness check (`200`) |
| `GET` | `/api/health/ready` | Public | Readiness check querying PostgreSQL (`200` ready, `503` unavailable) |

### Authentication

| Method | Path | Auth | Body / Query | Response |
| --- | --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Public | `{ name, email, password }` *(min 8 chars)* | `201` `{ success, message, user, token }` |
| `POST` | `/api/auth/login` | Public | `{ email, password }` | `200` `{ success, message, user, token }` |
| `GET` | `/api/auth/me` | Bearer | — | `200` `{ success, user }` |

### Readings CRUD

Valid slots: `MORNING`, `AFTER_BREAKFAST`, `AFTER_LUNCH`, `AFTER_DINNER`.
Valid glucose range: whole integers `40–600` (`mg/dL`). Dates use `YYYY-MM-DD` and cannot be in the future.

| Method | Path | Auth | Body / Query | Response |
| --- | --- | --- | --- | --- |
| `POST` | `/api/readings` | Bearer | `{ date, slot, glucoseLevel }` | `201` `{ success, message, reading }` |
| `GET` | `/api/readings` | Bearer | Optional `?date=YYYY-MM-DD` **or** `?month=YYYY-MM` *(mutually exclusive)* | `200` `{ success, readings }` |
| `GET` | `/api/readings/:id` | Bearer | Route param `:id` | `200` `{ success, reading }` |
| `PATCH` | `/api/readings/:id` | Bearer | Partial `{ date, slot, glucoseLevel }` | `200` `{ success, message, reading }` |
| `DELETE` | `/api/readings/:id` | Bearer | Route param `:id` | `204` empty body |

### Reports

All report endpoints accept an optional `?date=YYYY-MM-DD` target date (non-future, validated cleanly including leap years). When omitted, they default to today in `APP_TIMEZONE`.

| Method | Path | Auth | Coverage |
| --- | --- | --- | --- |
| `GET` | `/api/reports/daily` | Bearer | Single target day |
| `GET` | `/api/reports/month-to-date` | Bearer | 1st of target month through target day |
| `GET` | `/api/reports/previous-month` | Bearer | Full calendar month preceding target month |

Each `200` report response has the shape `{ success: true, period: { label, startDate, endDate }, summary: { readingCount, daysWithReadings, averageGlucose, minimumGlucose, maximumGlucose }, readings, dailyBreakdown }`.

</details>

---

## Testing

### Backend automated tests

Run the Jest + Supertest suite from `server/`:

```bash
cd server
npm test
```

- Covers **7 test suites / 78 tests**: configuration validation, health checks, Prisma schema/constraints, server startup behavior, auth flows, readings CRUD/validation, and report boundaries (including month boundaries, leap years, and historical report dates).

### Frontend verification

There is currently **no automated frontend test suite** (`client/` scripts cover `dev`, `build`, and `preview`). Frontend changes are verified with Vite production builds (`cd client && npm run build`) and headless browser checks against the live UI at both desktop and `375px` mobile widths.

---

## Project structure

```text
glucotrack-blood-glucose-tracker/
├── client/
│   ├── src/
│   │   ├── components/         # Layout, modals, cards, MonthlySummary, MonthlyGlucoseTrendChart
│   │   ├── contexts/           # AuthContext
│   │   ├── hooks/              # useReadingActions
│   │   ├── pages/              # Dashboard, Readings, Login, Register, NotFound
│   │   ├── services/           # Axios client & API wrappers
│   │   └── utils/              # Timezone-safe date helpers, slot metadata, validation
│   ├── .env.example
│   ├── package.json
│   └── vercel.json             # SPA fallback rewrite
├── docs/
│   ├── demo/
│   │   └── glucotrack-demo-walkthrough.webm
│   └── screenshots/            # GlucoTrack desktop & mobile screenshots
├── server/
│   ├── prisma/
│   │   ├── migrations/         # Initial PostgreSQL migration
│   │   ├── schema.prisma       # User, Reading, ReadingSlot enum & unique constraint
│   │   └── seed.js             # Idempotent demo account & sample readings
│   ├── src/
│   │   ├── config/             # Env validation, Postgres connectivity, Prisma client
│   │   ├── controllers/        # Auth, Readings, Reports controllers
│   │   ├── middleware/         # Bearer auth & centralized safe error handler
│   │   ├── routes/             # /api/health, /api/auth, /api/readings, /api/reports
│   │   ├── services/           # Core auth, readings CRUD, and report aggregation logic
│   │   └── utils/              # AppError, JWT helpers, bcrypt wrapper, DB health check
│   ├── tests/                  # 7 Jest + Supertest suites (78 tests)
│   ├── .env.example
│   └── package.json
├── .gitignore
├── docker-compose.yml          # Local PostgreSQL 16 service
└── README.md
```

---

## Notes and future improvements

### Implementation notes

- **Calendar-date storage over raw timestamps:** Treating reading dates as timezone-consistent `YYYY-MM-DD` boundaries avoids shifting an `Asia/Kolkata` night reading onto the previous UTC day.
- **Honest trend rendering:** When multiple days inside a month have no readings, the Recharts trend chart skips missing days rather than inventing zero or interpolated filler points.
- **Vercel serverless readiness:** Express routes run statelessly behind `JWT_SECRET`, and `/api/health/ready` surfaces database readiness without leaking connection strings or stack traces in `errorHandler.js`.

### Next things I would add

- **Automated frontend tests:** Add Vitest + React Testing Library coverage for timezone date helpers, form validation, and dashboard report-date switching, plus Playwright smoke tests.
- **CSV / PDF report exports:** Allow exporting a user's selected month or date range for personal recordkeeping or clinic visits.
- **Pagination for large histories:** Add cursor-based pagination or infinite scroll to `GET /api/readings` once a user accumulates months or years of daily entries.
- **Per-user timezone preference:** Persist a timezone setting on the user profile instead of relying solely on a deployment-wide `APP_TIMEZONE`.

---

GlucoTrack — *Track your readings. Understand your trends. Stay informed.* If you run into a setup issue locally, check [`server/.env.example`](server/.env.example) and run `npm run db:check` inside `server/`.
