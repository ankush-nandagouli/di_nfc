# API Documentation

Interactive OpenAPI documentation is served live at **`/api/v1/docs`** (raw JSON at **`/api/v1/openapi.json`**).

## Endpoints

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/v1/health` | Public | Service health, version, Cloudinary readiness, tap base URL. |
| `GET` | `/api/v1/openapi.json` | Public | OpenAPI 3.0 specification JSON. |
| `GET` | `/api/v1/docs` | Public | Interactive Swagger UI. |
| `GET` | `/api/v1/utils/device` | Public | Parses `User-Agent` for device family and bot likelihood. |
| `GET` | `/api/v1/qr/generate?data=<url>&format=svg\|png&size=320` | Public | Generates high-error-correction SVG/PNG QR code. Rejects non-HTTP(S) URLs. |
| `POST` | `/api/v1/vcard` | Public | Streams a sanitized vCard 3.0 (`.vcf`) contact file. |
| `POST` | `/api/v1/media/sign` | Bearer | Returns short-lived Cloudinary upload signature (keeps secret server-side). |
| `GET` | `/api/v1/auth/session` | Public | Describes auth mode and documentation link. |
| `GET` | `/api/v1/{users,businesses,cards,catalogue,analytics,notifications,audit}` | Bearer | Protected resource contract endpoints (return `401` without Bearer token). |

## Response Envelope

All JSON endpoints follow a consistent envelope:

```json
{ "success": true, "data": { ... } }
```

Errors return:

```json
{ "success": false, "error": { "code": "INVALID_URL", "message": "..." } }
```
