# Sweety — Blood Glucose Tracker

A production-quality blood glucose tracking web application for diabetes patients. Built as a technical assignment for **Kenpath Careers**.

---

## 🩺 Project Overview

Sweety helps diabetes patients log and monitor their blood glucose readings throughout the day, providing daily and monthly reports to track trends.

### Planned Features

- User registration and login (JWT authentication)
- Secure, user-specific glucose readings
- Add, edit and delete readings
- Four reading slots per day (Fasting, Pre-Lunch, Post-Lunch, Bedtime)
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

## 🐘 Docker PostgreSQL Setup

### 1. Supply the database password and start PostgreSQL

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

### 2. Verify the database is healthy

```bash
docker compose ps
```

You should see `sweety_postgres` with status **healthy**.

### 3. Stop the database

```bash
docker compose down
```

> To destroy the data volume as well: `docker compose down -v`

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
| `DATABASE_URL` | PostgreSQL connection string         | `postgresql://sweety_user:your_db_password_here@localhost:5432/sweety_db?schema=public` |
| `PORT`         | Backend server port                  | `5000`                                                                     |
| `JWT_SECRET`   | Secret key for JWT tokens            | *(generate a random string)*                                               |
| `CLIENT_URL`   | Frontend URL for CORS                | `http://localhost:5173`                                                    |

### Frontend (`client/.env`)

```bash
cd client
cp .env.example .env
```

| Variable       | Description          | Example                        |
| -------------- | -------------------- | ------------------------------ |
| `VITE_API_URL` | Backend API base URL | `http://localhost:5000/api`    |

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

| Command                | Description                   |
| ---------------------- | ----------------------------- |
| `npm run dev`          | Start server with auto-reload |
| `npm start`            | Start server (production)     |
| `npm run prisma:generate` | Generate Prisma client     |
| `npm run prisma:migrate`  | Run database migrations    |
| `npm run prisma:studio`   | Open Prisma Studio         |
| `npm test`             | Run tests                     |

### Frontend

| Command           | Description             |
| ----------------- | ----------------------- |
| `npm run dev`     | Start Vite dev server   |
| `npm run build`   | Build for production    |
| `npm run preview` | Preview production build|

---

## 📄 License

This project is part of a technical assignment for Kenpath Careers.

