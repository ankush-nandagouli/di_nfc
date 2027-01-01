# System Architecture

DI NFC is a production full-stack platform built on **React 19 + TypeScript + Vite**, **Express.js + TypeScript**, and **Supabase PostgreSQL** (via `pg` connection pooling).

```mermaid
flowchart LR
  Visitor["Public Visitor / NFC Tap"] -->|GET /c/:token| SPA["React 19 PWA"]
  Owner["Owner / Staff / Super Admin"] -->|HttpOnly Cookie Session| SPA
  SPA -->|/api/v1/*| API["Express.js API (server.ts)"]
  API -->|Parameterized SQL| PG["Supabase PostgreSQL"]
  API -->|Signed Upload Params| Cloudinary["Cloudinary (optional)"]
```

- All Firebase and Firestore code, rules, configs, and dependencies have been removed.
- All data is persisted live in Supabase PostgreSQL with zero mock fallbacks.
- Sessions are stored hashed (`SHA-256`) in the PostgreSQL `sessions` table and issued via `HttpOnly` cookies (with `Secure; SameSite=None; Partitioned` on HTTPS).
- Zero payment, billing, transaction, subscription, or renewal modules are included.
