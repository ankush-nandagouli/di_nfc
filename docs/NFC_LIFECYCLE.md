# NFC Card Lifecycle

Physical NFC tags are programmed **once** with a permanent URL (`https://<domain>/c/<redirectToken>`). Changing a business slug, theme, or reassignment never requires rewriting the physical chip.

## State Machine

```mermaid
stateDiagram-v2
  [*] --> UNASSIGNED: Register serial / Bulk CSV
  UNASSIGNED --> ASSIGNED: Assign to business
  ASSIGNED --> ACTIVE: Write & verify via Web NFC
  ACTIVE --> INACTIVE: Temporarily disable
  INACTIVE --> ACTIVE: Reactivate
  ACTIVE --> LOST: Report lost
  ACTIVE --> DAMAGED: Report damaged
  ACTIVE --> SUSPENDED: Admin suspend
  LOST --> RETIRED: Retire token
  DAMAGED --> RETIRED: Retire token
  SUSPENDED --> ACTIVE: Reinstate
```

## NTAG213 Byte Budget

NTAG213 tags provide **144 bytes** of user memory (137 bytes safe usable NDEF payload). The NFC Writer page calculates payload length including NDEF header + URI prefix overhead and prevents accidental overflow before writing.

## Browser Support

- **Writing/Reading**: Web NFC (`NDEFReader`) requires **Chrome on Android over HTTPS**.
- **Desktop / iOS Fallback**: Copy the permanent `/c/{redirectToken}` URL into an external writer app (e.g., NFC Tools) or scan the generated fallback QR code, then log the write inside the dashboard.
