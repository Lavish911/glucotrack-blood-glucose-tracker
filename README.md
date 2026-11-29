# Sweety — Blood Glucose Tracker

A production-quality blood glucose tracking web application for diabetes patients. Built as a technical assignment for **Kenpath Careers**.

---

## 🩺 Project Overview

Sweety helps diabetes patients log and monitor their blood glucose readings throughout the day, providing daily and monthly reports to track trends.

### Planned Features

- User registration and login (JWT authentication)
- Secure, user-specific glucose readings
- Add, edit and delete readings
- Four reading slots per day (`MORNING`, `AFTER_BREAKFAST`, `AFTER_LUNCH`, `AFTER_DINNER`)
- Daily, month-to-date and previous-month reports

---

## 🛠 Technology Stack

| Layer        | Technology                             |
| ------------ | -------------------------------------- |
| Frontend     | React.js, Vite, React Router, Axios   |
| Styling      | Tailwind CSS                           |
| Backend      | Node.js, Express.js                    |
| ORM          | Prisma                                 |
| Database     | PostgreSQL (Docker)                    |
| Auth         | bcrypt, JWT                            |
| Testing      | Jest, Supertest                        |

---

## 📁 Folder Structure

```
Sweety/
├── client/                 # React frontend (Vite)
├── server/
│   ├── prisma/             # Prisma schema & migrations
│   └── src/
│       ├── config/         # App configuration
│       ├── controllers/    # Route controllers
│       ├── middleware/      # Express middleware
│       ├── routes/         # API route definitions
│       ├── services/       # Business logic
│       └── utils/          # Utility functions
├── screenshots/            # App screenshots for documentation
├── docker-compose.yml      # PostgreSQL Docker setup
├── .gitignore
└── README.md
```

---

## ✅ Prerequisites

- **Node.js** ≥ 18.x
- **npm** ≥ 9.x
- **Docker** & **Docker Compose** (for PostgreSQL)
- **Git**

---

## 🐘 PostgreSQL Setup (Docker or Local)

### Option A: Docker PostgreSQL 16 (Recommended)

#### 1. Supply the database password and start PostgreSQL

Supply `POSTGRES_PASSWORD` via an environment variable (or a root `.env` file, which is gitignored):

```bash
# macOS / Linux / Git Bash
POSTGRES_PASSWORD=your_dev_password_here docker compose up -d
```

```powershell
# Windows PowerShell
$env:POSTGRES_PASSWORD="your_dev_password_here"
docker compose up -d
```

> **Note:** If a local PostgreSQL service is already running on port `5432`, stop it before starting the Docker container to avoid a port conflict. On Windows, use `127.0.0.1` instead of `localhost` in `DATABASE_URL` to avoid IPv6 (`::1`) Docker Desktop port-forwarding stalls.

#### 2. Verify the database is healthy

```bash
docker compose ps
```

You should see `sweety_postgres` with status **healthy**.

#### 3. Stop the database

```bash
docker compose down
```

> To destroy the data volume as well: `docker compose down -v`

### Option B: Local PostgreSQL (Temporary Fallback)

If Docker Desktop is not installed, you can point `DATABASE_URL` in `server/.env` to a local PostgreSQL instance (e.g., local PostgreSQL 18 on `localhost:5432`) after creating the `sweety_db` database. See `server/.env.example` for the connection string format.

---

## ⚙️ Environment Variables

### Backend (`server/.env`)

Copy the example file and fill in values:

```bash
cd server
cp .env.example .env
```

| Variable       | Description                          | Example                                                                    |
| -------------- | ------------------------------------ | -------------------------------------------------------------------------- |
| `DATABASE_URL` | PostgreSQL connection string         | `postgresql://sweety_user:your_db_password_here@127.0.0.1:5432/sweety_db?schema=public` |
| `PORT`           | Backend server port                     | `5000`                             |
| `APP_TIMEZONE`   | Canonical IANA timezone for calendar date validation (default `Asia/Kolkata`) | `Asia/Kolkata` |
| `JWT_SECRET`     | Secret key for JWT signing/verification | *(generate a random string)*       |
| `JWT_EXPIRES_IN` | JWT token lifetime (default `7d`)       | `7d`                               |
| `CLIENT_URL`   | Frontend URL for CORS                | `http://localhost:5173`                                                    |

### Frontend (`client/.env`)

```bash
cd client
cp .env.example .env
```

| Variable            | Description                                                                 | Example                     |
| ------------------- | --------------------------------------------------------------------------- | --------------------------- |
| `VITE_API_URL`      | Backend API base URL                                                        | `http://localhost:5000/api` |
| `VITE_APP_TIMEZONE` | Canonical IANA timezone for frontend dates (**must match `APP_TIMEZONE`**)  | `Asia/Kolkata`              |

---

## 🚀 Installation & Development

### Backend

```bash
cd server
npm install
cp .env.example .env        # then edit .env with your values
npx prisma generate
npm run dev
```

The API server will start at **http://localhost:5000**.

Health endpoints:
- `GET /api/health` — API process liveness check
- `GET /api/health/ready` — Database configuration and live PostgreSQL readiness check

Authentication endpoints:
- `POST /api/auth/register` — Register a new user and return JWT
- `POST /api/auth/login` — Authenticate user and return JWT
- `GET /api/auth/me` — Get current authenticated user profile (`Authorization: Bearer <token>`)

Blood glucose readings endpoints (JWT protected):
- `POST /api/readings` — Create a reading (`date`, `slot`, `glucoseLevel`)
- `GET /api/readings` — List authenticated user's readings (optional `date=YYYY-MM-DD` or `month=YYYY-MM`)
- `GET /api/readings/:id` — Retrieve one reading owned by the user
- `PATCH /api/readings/:id` — Update `glucoseLevel`, `date`, and/or `slot`
- `DELETE /api/readings/:id` — Delete a reading (`204 No Content`)

Blood glucose report endpoints (JWT protected):
- `GET /api/reports/daily` — Daily report (optional `date=YYYY-MM-DD`, defaults to today in `APP_TIMEZONE`)
- `GET /api/reports/month-to-date` — Current calendar month through today in `APP_TIMEZONE`
- `GET /api/reports/previous-month` — Complete previous calendar month in `APP_TIMEZONE`

> **Canonical Calendar Timezone (`APP_TIMEZONE` / `VITE_APP_TIMEZONE`, default `Asia/Kolkata`):** Reading dates are stored as timezone-less PostgreSQL `DATE` values (`YYYY-MM-DD`), while "today" for future-date validation is evaluated in `APP_TIMEZONE` (`Asia/Kolkata`). `VITE_APP_TIMEZONE` and `APP_TIMEZONE` **must match** so that frontend default reading dates and future-date restrictions (`Intl.DateTimeFormat('en-CA', { timeZone: VITE_APP_TIMEZONE })`) align with backend validation rather than `toISOString().slice(0, 10)` or arbitrary browser-local time.

### Frontend

```bash
cd client
npm install
cp .env.example .env
npm run dev
```

The dev server will start at **http://localhost:5173**.

---

## 📋 Development Commands

### Backend

| Command                   | Description                                  |
| ------------------------- | -------------------------------------------- |
| `npm run dev`             | Start server with auto-reload                |
| `npm start`               | Start server (production)                    |
| `npm run prisma:generate` | Generate Prisma client                       |
| `npm run prisma:migrate`  | Run `prisma migrate dev` (create/apply migrations) |
| `npm run prisma:studio`   | Open Prisma Studio                           |
| `npm run db:check`        | Verify PostgreSQL connectivity               |
| `npm test`                | Run Jest test suite                          |

---

## 🗄 Database Schema & Migrations

Sweety uses PostgreSQL managed through **Prisma ORM** (`server/prisma/schema.prisma`).

### Models & Enum

- **`ReadingSlot`** (`reading_slot` enum): `MORNING`, `AFTER_BREAKFAST`, `AFTER_LUNCH`, `AFTER_DINNER`
- **`User`** (`users` table):
  - `id` (`UUID`, primary key)
  - `name` (`String`)
  - `email` (`String`, unique — normalized to lowercase in application logic)
  - `password` (`String` — bcrypt hash)
  - `createdAt`, `updatedAt`
- **`Reading`** (`readings` table):
  - `id` (`UUID`, primary key)
  - `userId` (`UUID`, foreign key → `users.id` with `ON DELETE CASCADE`)
  - `date` (`DATE` via `@db.Date` to store calendar dates without timezone shifts)
  - `slot` (`ReadingSlot`)
  - `glucoseLevel` (`Int`, measured in mg/dL)
  - `createdAt`, `updatedAt`

### Relationships & Constraints

- **One-to-Many**: One `User` has many `Reading` records (`onDelete: Cascade`).
- **Unique Slot per Day**: `@@unique([userId, date, slot])` prevents duplicate readings for the same user, calendar date, and slot.
- **Query Index**: `@@index([userId, date])` accelerates daily and monthly date-range lookups.

### Migration Commands

```bash
cd server

# Validate schema and generate Prisma Client
npx prisma validate
npx prisma generate

# Apply migrations in development (creates new migration files when schema changes)
npx prisma migrate dev --name <migration_name>

# Apply existing migrations cleanly (e.g., staging/production or fresh DB)
npx prisma migrate deploy

# Inspect migration status
npx prisma migrate status
```

### Frontend

| Command           | Description             |
| ----------------- | ----------------------- |
| `npm run dev`     | Start Vite dev server   |
| `npm run build`   | Build for production    |
| `npm run preview` | Preview production build|

---

## 📄 License

This project is part of a technical assignment for Kenpath Careers.

