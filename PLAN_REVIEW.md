# YaadRakho Project Plan — Review & Recommendations

*Based on **YaadRakho: Project Plan (Version 1, 26 December 2026)**.*

This document captures the strong points of the current plan, the flaws and technical risks to watch out for, and concrete ways to make the plan stronger for both **real user retention (5–10 testers)** and **interview defensibility**.

---

## 1. Strong Points

### Product & Scope
- **Non-AI core first (R1):** Making the friend notebook genuinely useful by hand before adding AI is the right product decision. If manual note-taking and reminders don't stick, AI features won't save retention.
- **Clear "Not in scope" boundaries:** Explicitly ruling out native mobile apps, group chat, calls, E2EE, microservices, and custom ML training prevents classic scope creep.
- **Adult (18+) boundary:** Calling out Gemini API age restrictions upfront avoids compliance surprises later.

### Architecture & Tech Stack
- **Pragmatic modular monolith:** Starting with a single Spring Boot backend (`auth`, `friends`, `reminders`, `capture`, `imports`, `chat`, `vault`) and deferring Redis/RabbitMQ until measured need is easy to build, debug, and defend in an interview.
- **First-party session cookies via Netlify proxy:** Proxying API and OAuth requests through Netlify keeps `HttpOnly` session cookies first-party, avoiding third-party cookie blocking and JWT revocation headaches.
- **Short-lived WebSocket ticket:** Issuing a single-use ticket (`POST /api/ws-ticket`) to connect directly to Render solves the problem of proxies that don't cleanly forward WebSockets while keeping auth tight.

### Reliability, Security & AI Safety
- **Idempotent reminder delivery:** Combining an external scheduler, `FOR UPDATE SKIP LOCKED`, a unique constraint on `deliveries(reminder_id, occurrence_date)`, and an email provider idempotency key is solid distributed-systems practice.
- **Client-side Secrets Vault:** Encrypting secrets in the browser with a user passphrase—and explicitly accepting that the server cannot search them and a lost passphrase means lost data—is honest and secure.
- **Prompt injection & data privacy awareness:** Treating imported chat text as untrusted data, requiring structured JSON + user confirmation before saving, and noting the need for Gemini API billing before real user chats are all strong engineering habits.

---

## 2. Flaws, Risks & Gaps

### A. Product & UX Risks
1. **R3 (Chat) vs. Core Retention:**
   - The goal is *5–10 real people still using the app in week 2*. Testers already use WhatsApp, Telegram, and Instagram for 1-on-1 chat, photos, and voice notes; they are unlikely to switch to a separate web app just to message you.
   - Spending **Weeks 11–13 (3 full weeks)** on invites, WebSockets, room membership, and audio/photo delivery takes time away from features that directly drive retention (smart search, PWA push notifications, and frictionless capture).
2. **Cold Starts vs. "Quick-Add in a Few Seconds":**
   - Page 1 states: *"A quick-add button saves a note in a few seconds."*
   - Page 6 notes: *"Free Render services take about a minute to wake..."*
   - These directly conflict. If a tester opens YaadRakho on their phone to jot down a quick note and hits a 50–60 second spinner, they will abandon the habit before week 2.

### B. Architecture & Infrastructure Risks
3. **Netlify Proxy Timeout (~26–30s):**
   - Netlify proxy rewrites enforce a ~26–30 second request timeout. If a Render cold start or a large Gemini chat-import request exceeds that window, Netlify will return a `502`/`504` even if the backend eventually finishes.
4. **Spring Security OAuth2 Behind a Reverse Proxy:**
   - Without explicit forwarded-header handling (`server.forward-headers-strategy=framework`), Spring Security may build Google OAuth2 `redirect_uri` values using the internal Render hostname instead of the public Netlify domain, breaking login.
5. **External Scheduler Single Point of Failure:**
   - Relying on an external cron service to hit `POST /api/jobs/reminders` works, but there is no mention of alerting/health checks if the external cron stops firing, nor how failed email deliveries (e.g., transient 5xx from Resend) are retried vs. marked permanently failed.

### C. Database & Security Gaps
6. **Secrets Vault Key Derivation (`vault_items`):**
   - `vault_items` currently stores `(id, friend_id, ciphertext, iv, salt)` per item.
   - **Flaw 1:** Running PBKDF2/Argon2 separately for every item on unlock is slow and awkward.
   - **Flaw 2:** There is no clean way to verify whether a passphrase is wrong vs. data being corrupted, and changing a passphrase requires careful multi-row re-encryption.
7. **Timezone & Calendar Edge Cases:**
   - `important_dates` stores a `date` without a time. The plan doesn't specify how `users.timezone` maps a date (e.g., a birthday) to a `due_at` timestamp, or how `repeats_yearly` handles Feb 29 in non-leap years.
8. **Account Deletion & Linked Users (`friends.linked_user_id`):**
   - Page 5 promises data export and deletion (and DPDP Act compliance), and R3 links `friends` to `users` via `linked_user_id` and `room_members`. Deleting one user's account needs explicit cascade/nullify rules so it doesn't break the other user's friend record or chat history unexpectedly.
9. **Search Implementation Details:**
   - `GET /api/search?q=` is listed in R1, but there is no indexing strategy (`tsvector` / `pg_trgm` / `ILIKE`) defined in the database section.

### D. AI & Chat Import Gaps
10. **Hinglish Quick-Capture Disambiguation:**
    - Parsing *"Neha ka interview Friday ko hai"* reliably requires passing **current date, day of week, `users.timezone`, and the user's existing friend names/nicknames** into the Gemini prompt—plus handling cases where two friends share a first name or the friend doesn't exist yet.
11. **WhatsApp `.txt` Size & Cost Blowup:**
    - Active WhatsApp chats can easily exceed 20,000+ lines. Sending even chunked history without letting the user filter by date range (e.g., last 1–3 months) will burn Gemini tokens, hit latency/proxy timeouts, and produce noisy suggestions.
12. **Vector Embedding Sync (R4 `pgvector`):**
    - When a user edits or deletes a note/memory, its embedding must be updated or removed in sync; otherwise "Ask your memory" will return stale or deleted facts.

### E. Timeline & Stack Risks
13. **Stack Version Verification:**
    - **Java 25 + Spring Boot 4.2 + Spring AI 2.1** are cutting-edge versions. Compatibility issues or missing starter artifacts can eat into Weeks 1–2.
14. **Heavy Weeks 1–2:**
    - Setting up the monorepo, Docker Compose, Google OAuth2, Netlify proxy, Render deployment, and Neon DB in 20–30 hours (at 10–15 hrs/week) is tight if any OAuth/proxy debugging comes up.

---

## 3. How We Can Make It Better

### Product & Release Roadmap Improvements
1. **Swap R3 and R4 (or make Chat optional):**
   - Move **"Ask your memory" + Dashboard + Installable PWA with Web Push** into **R3**. Web Push notifications and instant PWA access directly improve retention for the 5–10 testers.
   - Keep **1-on-1 Chat** as **R4** (or a post-validation stretch goal) only if testers actually ask for it or you specifically want WebSockets for interviews.
2. **Solve Cold Starts Before Onboarding Testers (Week 8):**
   - Either upgrade Render to an always-on tier (~$5–7/mo) starting in Week 8, **or** build an optimistic/offline-first quick-add queue in the PWA (IndexedDB + background sync) so saving a note feels instant (<100ms) even while the backend wakes up.

### Architecture & Reliability Improvements
3. **Avoid Netlify Proxy Timeouts on Long Requests:**
   - Keep quick REST calls under Netlify's proxy limit, and for slow AI operations (like chat import), return `202 Accepted` immediately with an `import_id`, process asynchronously on the backend, and poll `GET /api/imports/{id}` from TanStack Query.
4. **Harden OAuth2 Behind Proxy:**
   - Set `server.forward-headers-strategy=framework` in Spring Boot and test the full Google OAuth callback URL on the live Netlify domain in Week 1.
5. **Add Reminder Observability:**
   - Track `last_run_at` / heartbeat for `/api/jobs/reminders` and log/alert if no run occurs within expected intervals. Distinguish `SENT`, `FAILED_RETRYABLE`, and `FAILED_PERMANENT` states on `deliveries` or `reminders`.

### Data Model & Security Improvements
6. **Upgrade the Secrets Vault Design:**
   - Move `vault_salt` (plus a small encrypted known-plaintext `vault_verifier`) onto `users`.
   - Derive the encryption key **once per unlock** in the browser, hold it in memory for the session, verify it against `vault_verifier` (giving instant "wrong passphrase" feedback), and keep a unique random `iv` per `vault_items` row.
   - Support passphrase rotation by re-encrypting all `vault_items` in a single API call.
7. **Specify Timezone & Search Rules Early:**
   - Define a standard notification hour (e.g., 09:00 in `users.timezone`, or user-configurable) for `important_dates`, and document Feb 29 handling (e.g., trigger on Feb 28 or Mar 1 in non-leap years).
   - Add PostgreSQL `pg_trgm` or `tsvector` GIN indexes in Flyway migrations for `friends`, `notes`, and `memories` so `GET /api/search?q=` stays fast.
   - Define `ON DELETE` foreign-key behavior for `users` deletion before R1/R3 migrations are written.

### AI & Import Improvements
8. **Standardize the Quick-Capture Prompt Contract:**
   - Always pass `{ current_datetime_iso, day_of_week, user_timezone, friends: [{ id, name, nickname }] }` to Gemini.
   - Return structured JSON with `confidence`, `matched_friend_id` (nullable), `proposed_friend_name`, `entry_type`, `due_date`, and `cleaned_text`.
9. **Client-Side Pre-Filtering for Chat Imports:**
   - Parse WhatsApp `.txt` / Telegram JSON **in the browser** (or pre-parse on upload) to show message count and let the user pick a **date range** (default: last 90 days) before sending trimmed chunks to Gemini.

### Week 1 Action Items
- [ ] Verify exact Maven/Gradle compatibility for Java 25, Spring Boot 4.2, and Spring AI 2.1 before writing boilerplate.
- [ ] Add `server.forward-headers-strategy=framework` from day one and verify Google OAuth2 callback via Netlify proxy.
- [ ] Decide whether to swap **R3 (Chat)** and **R4 (PWA Push + Memory Search)** so your Week 8–10 testers get the highest-value retention features first.
