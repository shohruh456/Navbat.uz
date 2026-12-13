# Navbat — Online Booking SaaS for Tashkent Service Businesses

**Navbat** is a B2B2C online appointment booking platform tailored for barbershops, beauty salons, and dental clinics in Tashkent, Uzbekistan (`Asia/Tashkent`, `UTC+5`, pricing in `UZS`, phone validation `+998XXXXXXXXX`).

## Demo Accounts

For the local in-memory backend:

- **Admin:** `control@navbat.uz`
- **Admin password:** `Navbat#Adm9x26!`
- **Owner:** `akmal@ustoz.uz`
- **Owner password:** `Ustoz#Own7k26!`

## Architecture & Folder Structure

```text
РІвЂќСљРІвЂќР‚РІвЂќР‚ backend/                     # NestJS + TypeScript + TypeORM + PostgreSQL API
РІвЂќвЂљ   РІвЂќСљРІвЂќР‚РІвЂќР‚ migrations/
РІвЂќвЂљ   РІвЂќвЂљ   РІвЂќСљРІвЂќР‚РІвЂќР‚ 001_initial_schema.sql
РІвЂќвЂљ   РІвЂќвЂљ   РІвЂќвЂќРІвЂќР‚РІвЂќР‚ 002_seed_tashkent_data.sql
РІвЂќвЂљ   РІвЂќвЂќРІвЂќР‚РІвЂќР‚ src/
РІвЂќвЂљ       РІвЂќСљРІвЂќР‚РІвЂќР‚ auth/                # JWT + bcrypt authentication & RBAC guards
РІвЂќвЂљ       РІвЂќСљРІвЂќР‚РІвЂќР‚ bookings/            # Slot calculation endpoint, booking creation, status updates
РІвЂќвЂљ       РІвЂќСљРІвЂќР‚РІвЂќР‚ businesses/          # Public business profile by slug
РІвЂќвЂљ       РІвЂќСљРІвЂќР‚РІвЂќР‚ common/utils/        # Pure calculateAvailableSlots() + Jest tests
РІвЂќвЂљ       РІвЂќСљРІвЂќР‚РІвЂќР‚ dashboard/           # Owner KPI stats & Staff/Services/WorkingHours CRUD
РІвЂќвЂљ       РІвЂќвЂќРІвЂќР‚РІвЂќР‚ database/            # TypeORM entities, seed.ts, and VaqtlyStore
РІвЂќСљРІвЂќР‚РІвЂќР‚ frontend/                    # React + Vite + Tailwind CSS + Lucide Icons
РІвЂќвЂљ   РІвЂќвЂќРІвЂќР‚РІвЂќР‚ src/pages/
РІвЂќвЂљ       РІвЂќСљРІвЂќР‚РІвЂќР‚ ClientBookingPage.tsx   # /book/:slug
РІвЂќвЂљ       РІвЂќвЂќРІвЂќР‚РІвЂќР‚ OwnerDashboardPage.tsx  # /dashboard
РІвЂќСљРІвЂќР‚РІвЂќР‚ docker-compose.yml           # PostgreSQL 16 service + auto-migrations
РІвЂќСљРІвЂќР‚РІвЂќР‚ .env.example                 # Environment variable template
РІвЂќвЂќРІвЂќР‚РІвЂќР‚ postman_collection.json      # Postman v2.1 API test collection
```

## Quick Start

### 1. Environment & PostgreSQL (Optional for local demo)
Copy `.env.example` to `.env`:
```bash
cp .env.example .env
```
If you have Docker installed, start PostgreSQL (auto-runs `001_initial_schema.sql` and `002_seed_tashkent_data.sql`):
```bash
docker compose up -d
```
> If `DATABASE_URL` is omitted, the backend automatically starts with a seeded Tashkent in-memory store (`chorsu-classic`, owner `owner@chorsu-barber.uz` / `password123`).

### 2. Run Backend (NestJS)
```bash
cd backend
npm install
npm test          # Runs Jest unit tests (calculateAvailableSlots)
npm run build
npm run start:dev # http://localhost:3000
```

### 3. Run Frontend (React + Vite)
```bash
cd frontend
npm install
npm run dev       # http://localhost:5173
```
- **Client Booking UI:** `http://localhost:5173/book/chorsu-classic`
- **Owner Dashboard:** `http://localhost:5173/dashboard` (demo login: `owner@chorsu-barber.uz` / `password123`)

## Core Endpoints
- `POST /api/auth/register` Р’В· `POST /api/auth/login` Р’В· `GET /api/auth/me`
- `GET /api/businesses/:slug`
- `GET /api/staff/:id/slots?date=YYYY-MM-DD&serviceId=ID`
- `POST /api/bookings` (transactional overlap protection РІвЂ вЂ™ `409 Conflict` on double booking)
- `PATCH /api/bookings/:id/status` (JWT `OWNER` / `STAFF`)
- `GET /api/dashboard/stats` Р’В· `GET /api/dashboard/bookings` Р’В· CRUD `/api/dashboard/staff`, `/api/dashboard/services`, `PUT /api/dashboard/staff/:id/working-hours`

## Postman Collection
Import `postman_collection.json` into Postman to test authentication, slot calculation, booking conflicts (`409`), and owner dashboard endpoints.
