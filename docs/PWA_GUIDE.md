# Progressive Web App (PWA) Guide

DI NFC uses **`vite-plugin-pwa`** with **Workbox** (`registerType: 'prompt'`) for installability and resilient offline shell caching without ever serving stale redirect or API responses.

## Included Assets

- `/public/icons/icon-192.png` (192×192)
- `/public/icons/icon-512.png` (512×512)
- `/public/icons/maskable-512.png` (512×512, safe-zone padded for Android adaptive icons)
- `/public/apple-touch-icon.png` (180×180 for iOS Add to Home Screen)
- `/public/offline.html` (offline fallback document)

## Caching Strategy

| Route / Pattern | Strategy | Rationale |
| --- | --- | --- |
| App shell (JS/CSS/fonts/images) | Precache / CacheFirst | Fast instant launch on repeat visits. |
| `/api/v1/*` | `NetworkOnly` | Prevents caching stale API responses or signed media requests. |
| `/c/*` | `NetworkOnly` | Permanent NFC redirects must always resolve the live assignment. |
| Firebase Auth / Firestore | `NetworkOnly` | Avoids stale authorization or card state. |

## In-App Controls

- **`PWAInstallButton`**: Appears in the header and Settings page; triggers native install prompt on Chromium or guides iOS Safari users.
- **`OfflineIndicator`**: Displays an unobtrusive offline banner when `navigator.onLine` drops.
- **`PWAUpdatePrompt`**: Notifies users when a new service worker build is waiting and reloads on confirmation.
