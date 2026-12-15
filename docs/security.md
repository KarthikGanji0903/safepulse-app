# Security Architecture & Rules Specification

## 1. Threat Model & Design Principles

The application adopts a **Zero-Trust Client** security model:

1. **Client Untrusted For Final Verification**: While clients initiate emergency notifications via timers, Cloud Functions validate ownership, prevent race conditions, and log provider responses.
2. **Strict Document Isolation**: All sensitive user records are stored strictly under subcollections scoped by the user's UID (`/users/{uid}/...`).
3. **No Secret Ingestion on Frontend**: Third-party credentials (such as Twilio Auth Tokens, SendGrid API keys, Firebase Admin credentials) are never compiled into frontend JavaScript bundles.

---

## 2. Firestore Data Hierarchy & Permissions

| Path | Read Access | Write Access | Validation Rules |
| :--- | :--- | :--- | :--- |
| `/users/{uid}` | `request.auth.uid == uid` | `request.auth.uid == uid` | Profile fields, schema validated |
| `/users/{uid}/emergencyContacts/{contactId}` | `request.auth.uid == uid` | `request.auth.uid == uid` | Phone & email validated, max contacts limit |
| `/users/{uid}/monitoringSessions/{sessionId}` | `request.auth.uid == uid` | `request.auth.uid == uid` | Timestamp bounded |
| `/users/{uid}/detectionEvents/{eventId}` | `request.auth.uid == uid` | `request.auth.uid == uid` | Confidence score in [0.0, 1.0], enum type |
| `/users/{uid}/emergencyIncidents/{incidentId}` | `request.auth.uid == uid` | `request.auth.uid == uid` | State machine transition valid |
| `/users/{uid}/emergencyIncidents/{id}/notifications/{nId}` | `request.auth.uid == uid` | Cloud Functions Admin Only | Untrusted clients cannot fabricate delivery |
| `/auditEvents/{auditId}` | Admin Only | Cloud Functions Admin Only | Immutable append-only audit trail |

---

## 3. Data Sanitization & Rate Limiting

- **Phone Number Validation**: E.164 standard formatting validation before persistence.
- **Incident Throttling**: A client cannot trigger more than 1 emergency incident within a 30-second window, preventing denial-of-service or continuous alarm spam.
- **CORS & Origin Hardening**: Functions endpoints restrict invocation to verified Firebase Auth tokens.
