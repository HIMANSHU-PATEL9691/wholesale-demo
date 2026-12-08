# JEWELLARIEFY ERP

Wholesale Jewellery ERP backed by **PostgreSQL + Prisma ORM** with Express/TypeScript API and React + Vite frontend.

## Architecture Overview

- **Backend (`backend/`)**: Express + TypeScript + Prisma ORM (`@prisma/client`), JWT authentication, RBAC (`ADMIN`, `STAFF`, `KARIGAR`), interactive `$transaction` workflows, and PostgreSQL `NUMERIC` arithmetic.
- **Frontend (`frontend/`)**: React + TypeScript + Vite (`http://localhost:3000`).
- **Database (`backend/prisma/`)**: Normalized PostgreSQL schema (`32` domain tables) and Prisma migrations.

## Prerequisites

- Node.js 20+
- PostgreSQL 16+ (or PostgreSQL 18)

## Quick Start

### 1. Backend Setup

```bash
cd backend
npm install
cp .env.example .env
# Edit .env with your local DATABASE_URL, JWT_SECRET, SEED_ADMIN_USERNAME, and SEED_ADMIN_PASSWORD
npx prisma generate
npx prisma migrate deploy
npm run db:seed
npm run dev
```

The backend API runs at `http://localhost:5000` (health check: `GET /api/health`).

### 2. Frontend Setup

```bash
cd frontend
npm install
npm run dev
```

The frontend runs at `http://localhost:3000`.

## Integration Tests & Builds

```bash
# Backend TypeScript build & schema validation
cd backend
npx prisma validate
npm run build

# PostgreSQL integration test suite (targets aurum_erp_test database)
npx ts-node tests/integration.test.ts

# Frontend type-check & production build
cd ../frontend
npx tsc --noEmit
npm run build
```

## Legacy MongoDB ETL Utility

An idempotent, restartable migration script is provided at `backend/src/scripts/migrateMongoToPostgres.ts`:

```bash
cd backend
npx ts-node src/scripts/migrateMongoToPostgres.ts --json-dir=<path-to-mongoexport-json> --report=migration-report.json
```
