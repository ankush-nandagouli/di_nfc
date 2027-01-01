# DI NFC — Digital NFC Business Card Management Platform

**Organization:** Dakshyam Innovations

Production-ready full-stack platform powered by **React 19 + TypeScript + Vite**, **Express.js + TypeScript**, and **Supabase PostgreSQL** — with zero Firebase/Firestore dependencies and zero mock data.

## Quick Start

```bash
cp .env.example .env
# Set DATABASE_URL to your Supabase PostgreSQL connection string
npm install
npm run migrate  # Creates/verifies normalized PostgreSQL schema
npm run dev      # Express API + Vite middleware on http://localhost:3000
npm test         # Vitest + Supertest suite against API & PostgreSQL
npm run lint     # TypeScript check (tsc --noEmit)
npm run build    # Production Vite + Workbox PWA build
```

## First-Run Admin Setup

When `users` has no `SUPER_ADMIN` account, opening `/login` displays the one-time **Initial Super Admin Setup** form (`POST /api/v1/auth/setup`). Once claimed, setup locks permanently and subsequent users sign in or register as `BUSINESS_OWNER`.

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Database Schema](docs/DATABASE_SCHEMA.md)
- [API Documentation](docs/API_DOCUMENTATION.md)
- [NFC Lifecycle](docs/NFC_LIFECYCLE.md)
- [PWA Guide](docs/PWA_GUIDE.md)
- [Security](docs/SECURITY.md)
- [Data Migration](docs/DATA_MIGRATION.md)
- [Deployment](docs/DEPLOYMENT.md)
- [Testing](docs/TESTING.md)
