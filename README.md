# YaadRakho

> A personal friend notebook (personal CRM) that helps you remember what matters about your friends and act on it at the right time.

See [PROJECT_DOCS.md](./PROJECT_DOCS.md) for the full architecture, data model, API contract, and Knowledge Transfer (KT) guide, and [PLAN_REVIEW.md](./PLAN_REVIEW.md) for the architectural review.

## Repository Structure

- `frontend/` — React, TypeScript, Vite, Tailwind CSS, TanStack Query
- `backend/` — Java 25, Spring Boot, Spring Security (Google OAuth2), Spring Session JDBC, Flyway, PostgreSQL
- `docker-compose.yml` — Local PostgreSQL (`pgvector/pgvector:pg17`)

## Quick Start (Local)

1. Copy `.env.example` to `.env` and fill in your Google OAuth2 credentials.
2. Start PostgreSQL:
   ```bash
   docker compose up -d
   ```
3. Start the backend:
   ```bash
   cd backend
   ./mvnw spring-boot:run
   ```
4. Start the frontend:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
5. Open `http://localhost:5173`.
