# Data Migration Strategy (Django → Modern Stack)

The legacy Django repository (`ankush-nandagouli/di_nfc`) used SQLite (`db.sqlite3`) with models under `cards/models.py`.

## Django-to-Target Model Map

| Legacy Django Model | New Target Model | Notes |
| --- | --- | --- |
| `auth.User` | `User` | Assign role (`SUPER_ADMIN`, `STAFF`, `BUSINESS_OWNER`). Require password reset or Google Sign-In on first login. |
| `cards.Business` | `Business` | Preserve `slug`, contact info, branding, theme preset, accent color. |
| `cards.NFCCard` | `NFCCard` | Preserve serial numbers and generate/map permanent `redirectToken`. |
| `cards.CatalogueItem` | `CatalogueItem` | Preserve pricing, descriptions, ordering, availability, and image URLs. |
| `cards.BusinessLink` | `BusinessLink` | Validate every URL matches `http:`/`https:` before import. |
| `cards.TapEvent` | `TapEvent` | Map `source` (`NFC`, `QR`, `DIRECT`), `eventType`, and timestamps. |

## Safe PostgreSQL Import Procedure (Self-Hosted Kit)

1. **Back up** the original `db.sqlite3` before any export.
2. Export tables to JSON or CSV using `sqlite3 -json db.sqlite3 "SELECT * FROM ..." > export.json`.
3. Provision PostgreSQL (locally via `docker-compose up -d postgres` or managed Postgres).
4. Set `DATABASE_URL` and `SEED_ADMIN_PASSWORD` in your environment.
5. Run `npx prisma migrate deploy` to create the normalized schema from `prisma/schema.prisma`.
6. Run `npx tsx prisma/seed.ts` to seed the initial Super Admin without hardcoded passwords.
7. Import exported JSON records via a one-off Node/Prisma script, validating URLs and slugs with `packages/shared/schemas/index.ts`.
8. Verify row counts and test `/c/{redirectToken}` resolution before retiring the legacy database.
