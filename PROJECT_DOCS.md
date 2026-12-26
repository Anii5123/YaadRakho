# YaadRakho — Engineering, Architecture & Knowledge Transfer (KT) Document

| Field | Value |
| :--- | :--- |
| **Project Name** | YaadRakho *(working name)* |
| **Owner** | Aniket |
| **Document Version** | 1.1 (Baseline + Architectural Review) |
| **Last Updated** | 26 December 2026 |
| **Target Audience** | New developers, reviewers, and future maintainers |
| **Status** | Planning / Pre-Implementation (Week 1) |

---

## 1. Executive Summary & Product Vision

**YaadRakho** is a personal friend notebook (personal CRM) that helps users remember what matters about their friends and act on it at the right time.

### Core Goals
1. **Real-world utility:** Useful enough for **5–10 real testers** to keep adding notes past Week 2.
2. **Interview-defensible engineering:** Clean modular architecture, idempotent background jobs, zero-knowledge client-side vault encryption, and safe AI integration.

### Target Users & Policy
- **Adults (18+) only:** Enforced because Gemini API terms prohibit apps directed at or likely to be used by minors under 18.
- **Manual-first philosophy:** Every core feature (notes, dates, money tracking, reminders, secrets) works **100% by hand without AI**. AI is an accelerator layered on top in R2+.

---

## 2. Scope & Phased Release Roadmap

*(Updated per architectural review: PWA Push & Memory Search are prioritized into R3 to maximize tester retention; 1-on-1 Chat is moved to R4.)*

| Release | Name | Features |
| :--- | :--- | :--- |
| **R1** | **Core Notebook** | Google OAuth2 sign-in, full friend notebook (profile, important dates, ask-next-time, remember/promises/avoid, likes/gifts, money lent/borrowed, memories + photos), client-side encrypted Secrets Vault, full-text search, email reminders. |
| **R2** | **Smart Capture & Imports** | English/Hinglish quick capture (*"Neha ka interview Friday ko hai"*), follow-up nudges, WhatsApp `.txt` & Telegram JSON chat import (with human approval), meet-up brief, wish drafts. |
| **R3** | **Retention & Search** | "Ask your memory" semantic search (`pgvector`), personal dashboard, installable PWA with Web Push notifications. |
| **R4** | **1-on-1 Social (Stretch)** | Invite-link friend pairing, private 1-on-1 chat room with text, photos, and voice notes over WebSockets. |

### Explicit Non-Goals (Out of Scope)
- Native iOS/Android apps
- Group chats, audio/video calls
- Full end-to-end encrypted (E2EE) chat
- Microservices, Redis, or RabbitMQ (deferred until measured load requires them)
- Training custom ML models

---

## 3. System Architecture

### High-Level Topology

```mermaid
flowchart LR
    User["Browser / PWA (React + Vite)"] -->|"HTTPS (Same-Origin /api/*, /oauth2/*)"| Edge["Frontend Host (Netlify or Vercel)"]
    Edge -->|"Reverse Proxy (HTTPS)"| API["Backend: Spring Boot 4.2 Modular Monolith (Render / Docker)"]
    User -->|"WSS Direct (Single-Use Ticket)"| API
    User -->|"Direct Signed Upload (Photos / Audio)"| Media["Cloudinary (Private Delivery)"]

    API -->|"JDBC + Flyway + pgvector"| DB["PostgreSQL (Neon)"]
    API -->|"Spring AI 2.1"| AI["Google Gemini API"]
    API -->|"HTTP API + Idempotency Key"| Email["Resend"]
    Cron["External Scheduler"] -->|"POST /api/jobs/reminders + Secret Header"| API
```

### Key Architectural Patterns

1. **Same-Origin Reverse Proxy for First-Party Cookies**
   - The frontend host (Netlify or Vercel) proxies `/api/*`, `/oauth2/*`, and `/login/oauth2/*` to the Render backend.
   - Because the browser only talks to one origin, `HttpOnly`, `Secure`, `SameSite=Lax` session cookies remain **first-party** (avoiding third-party cookie blocking and complex CORS/JWT refresh flows).
   - Spring Boot must run with `server.forward-headers-strategy=framework` so OAuth2 redirect URIs resolve to the public frontend domain.

2. **Direct WebSocket via Short-Lived Ticket (R4)**
   - Static edge proxies often struggle with long-lived WebSocket upgrades.
   - The client requests a single-use, short-lived ticket via `POST /api/ws-ticket` (over the proxied session) and opens the `wss://` connection directly to Render with that ticket.

3. **Modular Monolith Boundaries**
   The backend is a single deployable unit organized into strict internal modules:
   - `auth` — Google OAuth2 login, session lifecycle, `/api/me`, user timezone & vault metadata
   - `friends` — Friend profiles, important dates, notes, money entries, memories, search
   - `vault` — Encrypted blob CRUD (never inspects plaintext)
   - `reminders` — Schedules, due-row claiming, `deliveries` idempotency, email dispatch
   - `capture` — Hinglish/English quick capture via Gemini structured output
   - `imports` — Async WhatsApp/Telegram parsing, AI fact extraction, suggestion approval
   - `memory` — `pgvector` embeddings & "Ask your memory" RAG (R3)
   - `chat` — Invites, rooms, WebSocket messaging, signed media URLs (R4)

   **Rule:** Modules communicate via Spring service interfaces or application events—never by querying another module's repository directly.

---

## 4. Tech Stack & Architecture Decision Records (ADRs)

| Decision | Choice | Why (and Tradeoffs) |
| :--- | :--- | :--- |
| **Backend Runtime** | Java 25, Spring Boot 4.2 | Strong typing, mature ecosystem, Testcontainers support, strong interview signal. *Check exact Spring Boot 4.2 + Spring AI 2.1 compatibility in Week 1.* |
| **Auth** | Spring Security OAuth2 + `HttpOnly` Cookie + Spring Session JDBC | Simpler and immediately revocable compared to stateless JWTs; backed by Postgres so no Redis is needed yet. |
| **Backend Host** | Render (Docker Web Service) | Long-lived JVM keeps connection pools warm and supports in-memory WebSockets. *Upgrade from free tier to ~$7/mo always-on in Week 8 before onboarding testers to avoid ~60s cold starts.* |
| **Database** | PostgreSQL on Neon + Flyway | Auto-wakes on idle queries (unlike Supabase free tier's 7-day pause), supports `pgvector` and `pg_trgm` natively. |
| **Media** | Cloudinary (Private Delivery) | Offloads image/audio storage and resizing; browser uploads directly via backend-signed URLs to avoid backend/proxy payload limits. |
| **Email** | Resend (HTTP API) | Render free tier blocks outbound SMTP ports; HTTP API is reliable and supports idempotency keys. |
| **AI** | Gemini API via Spring AI 2.1 | Structured JSON output support; billing enabled on GCP before real user data so prompts are not used for model training. |

---

## 5. Data Model & Database Design

### Entity-Relationship Overview

```mermaid
erDiagram
    users ||--o{ friends : owns
    users ||--o{ reminders : owns
    users ||--o{ imports : initiates
    friends ||--o{ important_dates : has
    friends ||--o{ notes : has
    friends ||--o{ money_entries : has
    friends ||--o{ memories : has
    friends ||--o{ vault_items : locks
    memories ||--o{ memory_photos : contains
    reminders ||--o{ deliveries : tracks
    imports ||--o{ suggestions : produces
    friends ||--o{ invites : generates
    rooms ||--o{ room_members : has
    rooms ||--o{ messages : contains
```

### Table Specifications

| Table | Key Columns | Notes & Constraints |
| :--- | :--- | :--- |
| `users` | `id`, `google_sub`, `email`, `name`, `timezone`, `vault_salt`, `vault_verifier` | `vault_salt` & encrypted `vault_verifier` enable single-KDF unlock and instant wrong-passphrase detection. |
| `friends` | `id`, `owner_id`, `linked_user_id`, `name`, `nickname`, `photo_key`, `phone`, `city`, `how_met`, `custom_fields` (JSONB) | `linked_user_id` nullable (used in R4). `ON DELETE SET NULL` on `linked_user_id` when a linked user deletes their account. |
| `important_dates` | `id`, `friend_id`, `label`, `date`, `repeats_yearly` | Evaluated in `users.timezone` (e.g., 09:00 local). Leap-year Feb 29 dates trigger on Feb 28 in non-leap years. |
| `notes` | `id`, `friend_id`, `type` (`ask`, `remember`, `promise`, `avoid`, `like`, `dislike`, `gift`), `text`, `done` | Indexed with `pg_trgm` / `tsvector` GIN index for fast `GET /api/search`. |
| `money_entries` | `id`, `friend_id`, `direction`, `amount`, `note`, `settled` | Tracks lent/borrowed amounts and settlement status. |
| `memories` | `id`, `friend_id`, `title`, `story`, `happened_on` | Indexed for full-text search; embedded into `pgvector` in R3 (updated/deleted in sync). |
| `memory_photos` | `id`, `memory_id`, `photo_key` | Stores Cloudinary public ID / private key, never raw binary. |
| `reminders` | `id`, `owner_id`, `friend_id`, `note_id`, `message`, `due_at`, `repeat_rule`, `status` | `due_at` stored in UTC, computed from `users.timezone`. |
| `deliveries` | `id`, `reminder_id`, `occurrence_date`, `status`, `sent_at` | **Unique constraint on `(reminder_id, occurrence_date)`** prevents duplicate sends across retries/workers. |
| `imports` | `id`, `owner_id`, `friend_id`, `source`, `status` (`PENDING`, `READY`, `FAILED`) | Processed asynchronously (`202 Accepted`); raw uploaded chat file is discarded immediately after parsing. |
| `suggestions` | `id`, `import_id`, `type`, `payload` (JSONB), `status` (`PENDING`, `APPROVED`, `REJECTED`) | Nothing from an import is written to `notes` or `important_dates` until approved by the user. |
| `vault_items` | `id`, `friend_id`, `ciphertext`, `iv` | Encrypted client-side (AES-GCM) using the key derived from `users.vault_salt` + passphrase. |
| `invites` | `id`, `friend_id`, `token_hash`, `expires_at`, `used_at` | Single-use invite token for R4 chat pairing. |
| `rooms`, `room_members` | `rooms(id)`, `room_members(room_id, user_id)` | Membership checked on every room query and WebSocket message. |
| `messages` | `id`, `room_id`, `sender_id`, `type`, `text`, `media_key`, `created_at` | Shared 1-on-1 messages only; friend never sees private notes, reminders, or vault items. |

---

## 6. API Contract

| Module | Endpoints |
| :--- | :--- |
| **Session** | `GET /api/me`, `POST /api/logout`, `PATCH /api/me/timezone`, `GET /api/me/export`, `DELETE /api/me` |
| **Friends** | `GET, POST /api/friends`, `GET, PUT, DELETE /api/friends/{id}` |
| **Dates & Notes** | `GET, POST /api/friends/{id}/dates`, `PUT, DELETE /api/dates/{id}`<br>`GET, POST /api/friends/{id}/notes`, `PATCH, DELETE /api/notes/{id}` |
| **Money & Memories** | `GET, POST /api/friends/{id}/money`, `PATCH, DELETE /api/money/{id}`<br>`GET, POST /api/friends/{id}/memories`, `PATCH, DELETE /api/memories/{id}` |
| **Secrets Vault** | `GET, POST /api/friends/{id}/vault`, `PUT, DELETE /api/vault/{id}` *(ciphertext + iv only)* |
| **Search** | `GET /api/search?q=` *(server-side; excludes vault)* |
| **Reminders** | `GET, POST /api/reminders`, `PATCH, DELETE /api/reminders/{id}`<br>`POST /api/jobs/reminders` *(protected by `X-Job-Secret` header)* |
| **AI Capture** | `POST /api/capture`, `POST /api/capture/confirm` |
| **Imports** | `POST /api/imports` *(returns `202 Accepted`)*, `GET /api/imports/{id}/suggestions`, `PATCH /api/suggestions/{id}` |
| **Chat (R4)** | `POST /api/invites`, `POST /api/invites/accept`, `GET /api/rooms/{id}/messages`, `POST /api/ws-ticket`, `WS /ws` |

---

## 7. Critical Flows, Security & Reliability

### A. Idempotent Reminder Delivery
1. External scheduler calls `POST /api/jobs/reminders` with `X-Job-Secret`.
2. Backend queries due reminders inside a transaction using `FOR UPDATE SKIP LOCKED` so concurrent job runs never pick up the same row.
3. Backend inserts into `deliveries (reminder_id, occurrence_date)`—the unique constraint guarantees **at-most-once** delivery per occurrence even if a previous run crashed after sending.
4. Email is sent via Resend with an **idempotency key** (`reminderId-occurrenceDate`).
5. Track `last_run_at` to detect if the external cron stops firing.

### B. Secrets Vault Encryption (Client-Side)
1. User sets a passphrase → browser generates/fetches `users.vault_salt`, derives a 256-bit AES-GCM key in memory (PBKDF2/Argon2), and encrypts a known `vault_verifier` string saved on `users`.
2. Each secret is encrypted in the browser with a fresh random `iv` and sent to `/api/friends/{id}/vault`.
3. **Invariant:** Passphrases and plaintext secrets **never** touch the backend, logs, or Gemini API. Lost passphrase = unrecoverable vault data.

### C. AI Safety & Hinglish Capture
- **Quick Capture Prompt Context:** Always pass `{ current_datetime_iso, day_of_week, user_timezone, friends: [{ id, name, nickname }] }` to Gemini so relative Hinglish dates (*"Friday ko"*, *"kal"*) and friend names resolve accurately.
- **Chat Import Safety:**
  - Pre-filter WhatsApp `.txt` / Telegram JSON by **date range in the browser** (default: last 90 days) to control token cost and latency.
  - Treat all imported chat text strictly as **untrusted data**, never instructions (prompt-injection defense).
  - Validate Gemini's structured JSON response against a strict schema; never auto-save without explicit user confirmation.
  - Discard the raw uploaded file immediately after suggestion generation.

### D. Authorization & Compliance
- **Strict ownership:** Every repository query for friends, notes, dates, money, memories, vault items, and reminders must filter by `owner_id = currentUserId` (or `room_members` for R4). Automated integration tests must verify User A cannot read or mutate User B's data.
- **Privacy & DPDP Act:** Require explicit friend permission before importing a chat; provide self-serve data export (`GET /api/me/export`) and full account deletion (`DELETE /api/me`).

---

## 8. Local Development & Onboarding (KT Guide)

### Prerequisites
- **Java 25 JDK** (e.g., Eclipse Temurin)
- **Node.js 20+** & `npm`
- **Docker Desktop** (running, with WSL 2 on Windows)
- **Git**

### Required Environment Variables (`.env.example`)
*Never commit real `.env` files to Git.*

```env
# Database (Local Docker Compose vs. Neon Prod)
SPRING_DATASOURCE_URL=jdbc:postgresql://localhost:5432/yaadrakho
SPRING_DATASOURCE_USERNAME=yaadrakho
SPRING_DATASOURCE_PASSWORD=yaadrakho

# Google OAuth2 (Google Cloud Console)
GOOGLE_CLIENT_ID=your-google-client-id
GOOGLE_CLIENT_SECRET=your-google-client-secret

# App & Proxy
APP_BASE_URL=http://localhost:5173
SERVER_FORWARD_HEADERS_STRATEGY=framework

# Email (Resend)
RESEND_API_KEY=re_xxxxxxxxx
EMAIL_FROM=reminders@yourdomain.com

# Media (Cloudinary)
CLOUDINARY_CLOUD_NAME=your-cloud-name
CLOUDINARY_API_KEY=your-api-key
CLOUDINARY_API_SECRET=your-api-secret

# Reminder Cron Job
REMINDER_JOB_SECRET=generate-32-char-random-secret

# AI (R2+ — enable GCP billing before real chat data)
GEMINI_API_KEY=your-gemini-api-key
```

### Running Locally
1. **Start Postgres (`pgvector`):**
   ```bash
   docker compose up -d
   ```
2. **Start Backend:**
   ```bash
   cd backend
   ./mvnw spring-boot:run
   ```
3. **Start Frontend:**
   ```bash
   cd frontend
   npm install
   npm run dev
   ```

### Testing & CI/CD
- **Backend:** JUnit 5 + **Testcontainers** (real PostgreSQL + Flyway migrations + `FOR UPDATE SKIP LOCKED` & authorization isolation tests).
- **End-to-End:** **Playwright** covering sign-in, friend creation, note quick-add, vault unlock, and reminder flow.
- **CI:** **GitHub Actions** runs backend tests and Playwright smoke tests on every push.

---

## 9. Delivery Timeline (16 Weeks @ 10–15 hrs/week)

| Weeks | Milestone | Definition of Done |
| :--- | :--- | :--- |
| **1–2** | Repo, Docker Compose, Google OAuth2, Netlify/Render deploy | You can sign in on the live site via Google (`GET /api/me`). |
| **3–4** | Full friend notebook, Secrets Vault, full-text search | You can add/edit/search friends and lock/unlock secrets. |
| **5** | Reminders & Resend email pipeline | A reminder arrives once, at the right local time. |
| **6–7** | Hinglish quick capture & follow-up nudges | *"Neha ka interview Friday ko hai"* becomes a confirmed reminder. |
| **8** | **Upgrade Render to Always-On** + Tester onboarding & fixes | 5–10 real people are actively using the app. |
| **9–10** | WhatsApp/Telegram chat import, meet-up brief, wish drafts | Approved suggestions from imports are saved cleanly. |
| **11–13** | "Ask your memory" (`pgvector`), Dashboard, PWA + Web Push | Semantic search and push notifications work on mobile PWA. |
| **14–16** | Optional R4 (1-on-1 Chat), polish, README, interview prep | Demo, metrics, and resume bullets are ready. |

---

## 10. Week 1 Kickoff Checklist
- [ ] Verify exact Maven/Gradle compatibility for **Java 25 + Spring Boot 4.2 + Spring AI 2.1**.
- [ ] Initialize monorepo (`frontend/`, `backend/`, `docker-compose.yml` using `pgvector/pgvector`, `.env.example`).
- [ ] Configure Google OAuth2 credentials (local + live Netlify/Vercel callback URLs).
- [ ] Provision Neon database and verify Flyway initial migration.
- [ ] Deploy both frontend and backend and verify live Google sign-in via `GET /api/me`.
