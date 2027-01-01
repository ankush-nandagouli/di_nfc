# Deployment Guide

## Required Environment Variables

Set these on your server host (never commit `.env`):

- `DATABASE_URL` — Supabase PostgreSQL connection string (`postgresql://...`).
- `PORT` — Server port (default `3000`).
- `NODE_ENV` — `production`.
- `FRONTEND_ORIGIN` — Public HTTPS origin of your app.
- `TAP_BASE_URL` — Permanent base URL written onto NFC chips (e.g., `https://tap.dakshyaminnovations.in`).
- `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` (optional, for signed media uploads).

## Build & Run

```bash
npm ci
npm run migrate
npm run build
npm start
```

Or deploy via Docker:

```bash
docker build -t di-nfc .
docker run -p 3000:3000 --env-file .env di-nfc
```
