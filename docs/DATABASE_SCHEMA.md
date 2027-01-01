# Database Schema (Supabase PostgreSQL)

All tables are created idempotently by `server/db/migrate.ts` (`npm run migrate` and automatically on server startup). An aligned standalone Prisma schema is also maintained in `prisma/schema.prisma`.

## Tables

| Table | Purpose |
| --- | --- |
| `users` | Accounts, `scrypt` password hashes, role (`SUPER_ADMIN`, `STAFF`, `BUSINESS_OWNER`), `is_active`. |
| `sessions` | Revocable server-side sessions storing SHA-256 hashed opaque tokens and expiry timestamps. |
| `businesses` | Public business profiles, unique `slug`, contact info, branding, theme preset, accent color, status. |
| `staff_business_assignments` | Staff-to-business RBAC assignment mapping. |
| `nfc_cards` | Hardware inventory, unique `serial_number`, permanent `redirect_token`, status lifecycle, write history. |
| `catalogue_items` | Products/services with INR pricing, discounts, availability, ordering. |
| `business_links` | Custom safe (`http:`/`https:`) external links. |
| `tap_events` | Privacy-safe NFC/QR/direct views and CTA interaction logs with daily hashed visitor IDs. |
| `link_clicks` | Per-link click analytics linked to `business_links`. |
| `notifications` | User-scoped alerts and admin announcements. |
| `audit_logs` | Immutable security trail of role, business, card, and setting changes. |
| `platform_settings` | Global site name, tap base URL, support WhatsApp, default country. |
