# Security Architecture & Safeguards

- **Authentication**: Custom email/password login hashed with `scrypt` (16-byte random salt + constant-time `timingSafeEqual` verification). Opaque session tokens are stored SHA-256 hashed inside PostgreSQL `sessions`.
- **First-Run Admin Claim**: When zero `SUPER_ADMIN` rows exist, `POST /api/v1/auth/setup` atomically locks the `users` table in a transaction, creates the first admin, and permanently locks itself.
- **Session Cookies & CSRF**: Sessions emit `HttpOnly` cookies (`Secure; SameSite=None; Partitioned` over HTTPS) with no tokens in `localStorage`. Cookie mutations require `X-Requested-With: DI-NFC` or matching `Origin`/`Host`.
- **RBAC & IDOR Protection**: Every protected endpoint verifies session validity, `is_active`, role permissions, and resource ownership/staff assignment via parameterized SQL.
- **Input & Output Safety**: URLs allow `http:`/`https:` only; vCards escape CR/LF and reserved delimiters; CSV exports neutralize spreadsheet formulas; Helmet + rate limiting protect all endpoints.
- **Secrets**: `DATABASE_URL` and `CLOUDINARY_API_SECRET` live only in server-side environment variables (never committed or exposed to the browser). Rotate any database credentials shared outside secure secret managers before public launch.
