# Testing Guide

## Available Automated Suites

Run unit and API integration tests with Vitest + Supertest:

```bash
npm test
```

### What Is Covered

- **`tests/api.test.ts`**:
  - `GET /api/v1/health` returns envelope and service metadata.
  - `GET /api/v1/openapi.json` returns valid OpenAPI JSON.
  - `GET /api/v1/utils/device` parses mobile user agents accurately.
  - `GET /api/v1/qr/generate` generates both SVG and PNG QR codes and rejects `javascript:` URLs.
  - `POST /api/v1/vcard` strips CRLF and escapes reserved vCard delimiters.
  - `POST /api/v1/media/sign` and all protected module routes return `401` without a Bearer token.
- **`tests/shared.test.ts`**:
  - URL scheme validation (`http:`/`https:` only).
  - CSV formula neutralization.
  - vCard field & filename sanitization.
  - Device & bot detection helpers.
  - `slugify`, `cleanDigits`, `formatCurrency`.
  - Zod schemas for businesses, NFC cards, links, and catalogue items.

## Typechecking, Linting & Production Build

```bash
npm run lint     # tsc --noEmit
npm run build    # Vite + PWA service worker bundle
```

## Manual Verification Checklist

- Sign in with Google and confirm Super Admin / Staff / Business Owner navigation scoping.
- Create a business, add a catalogue item and custom link, and open `/{slug}` in a mobile viewport.
- Register an NFC card, inspect `/c/{redirectToken}`, and test QR download (PNG & SVG).
- Verify offline banner toggles when network is disabled and PWA install prompt appears on supported browsers.
