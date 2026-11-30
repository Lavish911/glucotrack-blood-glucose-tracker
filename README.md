# Sweety — Blood Glucose Tracker

A blood glucose tracking web application for diabetes patients, built as a technical assignment for **Kenpath Careers**.

---

## 🩺 Project Overview

Sweety helps patients log and review daily blood glucose readings (`mg/dL`) across four daily meal slots and track daily, month-to-date, and previous-month summaries.

### Implemented Features

- **User authentication:** Registration, sign-in, session restoration (`GET /api/auth/me`), bcrypt password hashing, and HS256 JWT authentication.
- **Secure blood glucose readings CRUD:** Create, list (with `date` or `month` filters), inspect, edit, and delete readings scoped strictly to the authenticated user (`40–600 mg/dL` integers).
- **Four daily reading slots:** `MORNING`, `AFTER_BREAKFAST`, `AFTER_LUNCH`, and `AFTER_DINNER` (displayed in the UI as **Morning**, **After Breakfast**, **After Lunch**, and **After Dinner**), enforced uniquely per `(userId, date, slot)`.
- **Dashboard & monthly summaries:** Daily overview, 4-slot daily progress tracker, chronological selected-day readings, month-to-date summary, and previous calendar month summary displayed on `/dashboard` for a selectable non-future report date (defaulting to today in `APP_TIMEZONE`), plus full filterable history on `/readings`.
- **Canonical calendar timezone:** `APP_TIMEZONE` / `VITE_APP_TIMEZONE` (default `Asia/Kolkata`) for consistent calendar-date validation and summaries without UTC date-shift issues.

---

## 🛠 Technology Stack

| Layer        | Technology                               |
| ------------ | ---------------------------------------- |
| Frontend     | React, Vite, React Router, Axios         |
| Styling      | Tailwind CSS v4                          |
| Backend      | Node.js, Express 5                       |
| ORM          | Prisma 6                                 |
| Database     | PostgreSQL 16 (Docker Compose)           |
| Auth         | bcryptjs, JWT (`jsonwebtoken`)           |
| Testing      | Jest, Supertest                          |

---

## 📁 Folder Structure

```
Sweety/
├── client/                 # React frontend (Vite + Tailwind CSS v4)
├── server/
│   ├── prisma/             # Prisma schema, migrations, and seed.js
│   ├── src/
│   │   ├── config/         # App, database, and Prisma configuration
│   │   ├── controllers/    # Express route controllers
│   │   ├── middleware/      # JWT auth and centralized error handler
│   │   ├── routes/         # Health, auth, readings, and reports routes
│   │   ├── services/       # Business logic and report aggregation
│   │   └── utils/          # Password, JWT, error, and DB check helpers
│   └── tests/              # Jest + Supertest test suites
├── screenshots/            # Application screenshots
├── docker-compose.yml      # Root PostgreSQL Docker Compose service
├── .gitignore
└── README.md
```

---

## ✅ Prerequisites

- **Node.js** ≥ 18.x
- **npm** ≥ 9.x
- **Docker** & **Docker Compose** (recommended for PostgreSQL 16)
- **Git**

---

## 🚀 Fresh-Clone Quickstart

### 1. Backend Installation & Database Setup

#### 1. Clone the repository

```bash
git clone <repository-url>
cd Sweety
```

#### 2. Install backend dependencies

```bash
cd server
npm install
```

#### 3. Configure `server/.env`

Copy `server/.env.example` to `server/.env`:

```bash
# macOS / Linux / Git Bash
cp .env.example .env
```

```powershell
# Windows PowerShell
Copy-Item .env.example .env
```

Edit `server/.env` with your local values:
- Replace `your_db_password_here` in `DATABASE_URL` with the password you will pass to Docker PostgreSQL (`POSTGRES_PASSWORD`).
- Replace `JWT_SECRET` with a strong random string (the server rejects missing or placeholder `your_jwt_secret_here` values at startup).
- Keep `127.0.0.1` in `DATABASE_URL` on Windows to avoid IPv6 (`::1`) Docker Desktop port-forwarding stalls.

#### 4. Start PostgreSQL using Docker Compose (from repository root)

Return to the repository root (`Sweety/`), supply `POSTGRES_PASSWORD` (matching the password in `server/.env`), and start PostgreSQL:

```bash
# macOS / Linux / Git Bash
cd ..
POSTGRES_PASSWORD=your_db_password_here docker compose up -d
docker compose ps
```

```powershell
# Windows PowerShell
cd ..
$env:POSTGRES_PASSWORD="your_db_password_here"
docker compose up -d
docker compose ps
```

Wait until `sweety_postgres` reports status **healthy**.

To stop the container later:

```bash
docker compose down          # keeps sweety_pgdata volume
# docker compose down -v     # removes volume and all database data
```

> **Local PostgreSQL fallback (without Docker):** If Docker is unavailable, create the `sweety_db` database on a local PostgreSQL instance and point `DATABASE_URL` in `server/.env` to `127.0.0.1:5432` (see Option B in `server/.env.example`). Stop any conflicting local PostgreSQL service on port `5432` before running Docker PostgreSQL.

#### 5. Generate Prisma Client

```bash
cd server
npx prisma generate
```

#### 6. Apply database migrations

```bash
npx prisma migrate deploy
```

#### 7. Seed the demo account

```bash
npm run seed
```

#### 8. Start the backend server

```bash
npm run dev
```

For production mode: `npm start`. The API server starts at **http://localhost:5000**.

---

### 2. Frontend Installation & Startup

Open a second terminal at the repository root:

```bash
cd client
npm install
cp .env.example .env       # PowerShell: Copy-Item .env.example .env
npm run dev
```

The Vite development server starts at **http://localhost:5173**.

To create a production build:

```bash
cd client
npm run build
npm run preview
```

#### Implemented Frontend Routes

| Route        | Access    | Purpose |
| ------------ | --------- | ------- |
| `/login`     | Public    | Sign in with email and password (redirects to `/dashboard` if signed in) |
| `/register`  | Public    | Create an account (redirects to `/dashboard` if signed in) |
| `/dashboard` | Protected | Displays daily overview, 4-slot daily progress, selected-day readings, month-to-date summary, and previous-month summary for the selected report date (default today), plus create/edit/delete controls (new readings always default to today's date) |
| `/readings`  | Protected | Displays full reading history with `date` (`YYYY-MM-DD`) and `month` (`YYYY-MM`) filters, plus create/edit/delete controls |

> **Note on reports:** Daily, month-to-date, and previous-month summaries are displayed directly on `/dashboard`. There is no separate `/reports` page.

---

## 👤 Demo Account

Running `npm run seed` from `server/` creates/refreshes a seeded demonstration user with readings across today, earlier in the current month, and the previous calendar month:

- **Email:** `demo@sweety.local`
- **Password:** `SweetyDemo2026!`

**Important:**
- This is a **public demonstration account**, not a private account.
- Anyone with access to the repository can sign in using these credentials.
- Re-running `npm run seed` intentionally resets the demo user's name and password back to the documented demo credentials and refreshes its seeded readings (without deleting unrelated users or readings).
- Do not store personal, sensitive, or real health information in this account.

---

## ⚙️ Environment Variables

### Backend (`server/.env`)

| Variable         | Description | Example |
| ---------------- | ----------- | ------- |
| `DATABASE_URL`   | PostgreSQL connection string | `postgresql://sweety_user:your_db_password_here@127.0.0.1:5432/sweety_db?schema=public` |
| `PORT`           | Backend server port (default `5000`) | `5000` |
| `APP_TIMEZONE`   | Canonical IANA timezone for calendar dates and validation (default `Asia/Kolkata`) | `Asia/Kolkata` |
| `JWT_SECRET`     | Secret key for HS256 JWT signing/verification (required, non-placeholder) | *(strong random string)* |
| `JWT_EXPIRES_IN` | JWT token lifetime (default `7d`) | `7d` |
| `CLIENT_URL`     | Allowed frontend origin for CORS (default `http://localhost:5173`) | `http://localhost:5173` |

### Frontend (`client/.env`)

| Variable            | Description | Example |
| ------------------- | ----------- | ------- |
| `VITE_API_URL`      | Backend API base URL (defaults to `http://localhost:5000/api`) | `http://localhost:5000/api` |
| `VITE_APP_TIMEZONE` | Canonical IANA timezone for frontend dates (**must match `APP_TIMEZONE`**) | `Asia/Kolkata` |

> **Canonical Calendar Timezone (`APP_TIMEZONE` / `VITE_APP_TIMEZONE`, default `Asia/Kolkata`):** Reading dates are stored as timezone-less PostgreSQL `DATE` values (`YYYY-MM-DD`), while "today" for defaults and future-date restrictions is evaluated in `APP_TIMEZONE` / `VITE_APP_TIMEZONE` (`Intl.DateTimeFormat('en-CA', { timeZone })`) rather than `toISOString().slice(0, 10)` or arbitrary browser-local time.

---

## 🔌 Backend API Endpoints

- **Health:**
  - `GET /api/health` — Process liveness check
  - `GET /api/health/ready` — Live PostgreSQL configuration and connectivity check
- **Authentication:**
  - `POST /api/auth/register` — Register user and return JWT (`{ success, message, user, token }`)
  - `POST /api/auth/login` — Authenticate user and return JWT (`{ success, message, user, token }`)
  - `GET /api/auth/me` — Current authenticated user profile (`Authorization: Bearer <token>`)
- **Readings (JWT protected):**
  - `POST /api/readings` — Create reading (`date`, `slot`, integer `glucoseLevel` `40–600`)
  - `GET /api/readings` — List authenticated user's readings (optional `date=YYYY-MM-DD` or `month=YYYY-MM`, mutually exclusive)
  - `GET /api/readings/:id` — Retrieve one reading owned by the authenticated user
  - `PATCH /api/readings/:id` — Update `glucoseLevel`, `date`, and/or `slot`
  - `DELETE /api/readings/:id` — Delete reading (`204 No Content`)
- **Reports (JWT protected):**
  - `GET /api/reports/daily` — Daily report (optional `date=YYYY-MM-DD`, defaults to today in `APP_TIMEZONE`; future dates rejected)
  - `GET /api/reports/month-to-date` — 1st of the selected date's month through the selected date (optional `date=YYYY-MM-DD`, defaults to today in `APP_TIMEZONE`)
  - `GET /api/reports/previous-month` — Complete previous calendar month relative to the selected date (optional `date=YYYY-MM-DD`, defaults to today in `APP_TIMEZONE`)

---

## 🧪 Testing & Development Commands

### Mocked Unit/API Tests vs. Live Database Checks

- **`npm test` (Jest + Supertest):** Runs the 7 backend test suites (`78` tests) with Prisma mocked in route/service specs (`health`, `config`, `schema`, `startup`, `auth`, `readings`, `reports`). These tests do not require or mutate live PostgreSQL data.
- **`npm run db:check`:** Verifies live `DATABASE_URL` configuration and executes an actual PostgreSQL query via Prisma.

### Backend (`server/`)

| Command                   | Description                                      |
| ------------------------- | ------------------------------------------------ |
| `npm run dev`             | Start server with auto-reload (`node --watch`)   |
| `npm start`               | Start server                                     |
| `npm run prisma:generate` | Generate Prisma Client                           |
| `npm run prisma:migrate`  | Run `prisma migrate dev`                         |
| `npm run prisma:studio`   | Open Prisma Studio                               |
| `npm run seed`            | Run `npx prisma db seed` (`prisma/seed.js`)      |
| `npm run db:check`        | Verify live PostgreSQL connectivity              |
| `npm test`                | Run Jest test suite                              |

### Frontend (`client/`)

| Command           | Description              |
| ----------------- | ------------------------ |
| `npm run dev`     | Start Vite dev server    |
| `npm run build`   | Build for production     |
| `npm run preview` | Preview production build |

### Prisma Maintenance Commands

```bash
cd server
npx prisma validate
npx prisma generate
npx prisma migrate deploy
npx prisma migrate status
```

---

## 🗄 Database Schema

Sweety uses PostgreSQL managed through **Prisma ORM** ([server/prisma/schema.prisma](server/prisma/schema.prisma)):

- **`ReadingSlot`** (`reading_slot` enum): `MORNING`, `AFTER_BREAKFAST`, `AFTER_LUNCH`, `AFTER_DINNER`
- **`User`** (`users` table): `id` (`UUID`), `name`, `email` (unique, normalized lowercase), `password` (`bcryptjs` hash), `createdAt`, `updatedAt`
- **`Reading`** (`readings` table): `id` (`UUID`), `userId` (`UUID`, `ON DELETE CASCADE` → `users.id`), `date` (`@db.Date`), `slot` (`ReadingSlot`), `glucoseLevel` (`Int`, mg/dL), `createdAt`, `updatedAt`
  - Unique constraint: `@@unique([userId, date, slot])`
  - Query index: `@@index([userId, date])`

---

## 🛠 Troubleshooting

- **Docker / PostgreSQL not running (`P1001` / connection refused):** Ensure Docker Desktop is running and `docker compose ps` (from the repository root) reports `sweety_postgres` as **healthy**. On Windows, verify `DATABASE_URL` uses `127.0.0.1` instead of `localhost`.
- **Port `5432`, `5000`, or `5173` already in use:** Stop any local PostgreSQL service using port `5432` before starting Docker Compose, or update `PORT` in `server/.env` (and matching `VITE_API_URL` in `client/.env`) if port `5000` is occupied.
- **Missing tables / migrations (`P2021` relation does not exist):** Run `npx prisma migrate deploy` from `server/`, followed by `npm run seed` if you want the demo account populated.
- **Startup fails with `JWT_SECRET` configuration error:** The server refuses to listen if `JWT_SECRET` is empty, missing, or left as `your_jwt_secret_here`. Set a strong non-placeholder secret in `server/.env`.
- **`CLIENT_URL` / CORS blocked requests:** Ensure `CLIENT_URL` in `server/.env` matches the exact origin of the running frontend (for example, `http://localhost:5173`).
- **Incorrect `DATABASE_URL` or PostgreSQL credentials (`P1000` / `P1003`):** Verify that the username (`sweety_user`), database (`sweety_db`), and password in `server/.env` match the `POSTGRES_PASSWORD` used when initializing the Docker container. If the volume already holds a different password, either match it or recreate the dev volume with `docker compose down -v`.
- **Frontend cannot reach backend or dates look shifted:** Confirm `VITE_API_URL` in `client/.env` points to your running backend `/api` URL (default `http://localhost:5000/api`) and `VITE_APP_TIMEZONE` matches `APP_TIMEZONE` (`Asia/Kolkata`).

---

## Notes

- **Assumptions:**
  - Single-patient tracking model where every reading belongs strictly to the authenticated user (`userId`).
  - Glucose readings are whole integers from `40` to `600 mg/dL` across four fixed slots (`Morning`, `After Breakfast`, `After Lunch`, `After Dinner`). Enforcing `@@unique([userId, date, slot])` in PostgreSQL also guarantees a hard cap of at most four readings per day.
  - Opening the **Log reading** modal from the dashboard always defaults its date field to today's date in the configured timezone, even while browsing historical report dates.
- **Timezone behavior:** Reading dates are stored as timezone-less PostgreSQL `DATE` (`YYYY-MM-DD`) values, while "today" defaults and future-date checks are evaluated consistently in `APP_TIMEZONE` and `VITE_APP_TIMEZONE` (default `Asia/Kolkata`) to avoid midnight UTC shifts.
- **Reporting date-range behavior:** The `/dashboard` report date picker defaults to today and prevents selecting future dates. Choosing a date `D` updates all three reports together:
  - **Daily:** Readings recorded on `D`.
  - **Month-to-date:** `1st` of `D`'s month through `D`.
  - **Monthly (Previous month):** Complete prior calendar month relative to `D` (including January-to-December year rollover and leap-year February lengths).
- **Informational use only:** Sweety is built for personal blood glucose tracking and assignment demonstration purposes only. It does **not** provide medical diagnosis, clinical interpretation, or treatment advice.
- **Future improvements:**
  - Interactive trend charts (e.g., Recharts) across daily/monthly windows.
  - Server-side pagination on `GET /api/readings` (`page` / `limit`).
  - Automated frontend unit and component tests (e.g., Vitest + React Testing Library).

---

## 📄 License

This project is part of a technical assignment for Kenpath Careers.
