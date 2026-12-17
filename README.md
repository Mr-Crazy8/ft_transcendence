*This project has been created as part of the 42 curriculum by abrami, ayoakouh, anel-men, melkess.*

# Verity — ft_transcendence

## Description

**Verity** is an expertise-driven social publishing platform built for `ft_transcendence`. Instead of letting anyone publish unverified claims, credibility is earned first: before a user can publish posts, comment, like, add friends, or message peers, they must pass an AI-powered knowledge interview in their declared field (`engineering`, `product`, `datascience`, or `business`). Until verified, accounts stay in read-only mode so readers can trust that authors have demonstrated domain knowledge.

The platform replaces the classic Pong game entirely with a full social network.

### Key Features

- **AI Knowledge Interview** — generates three domain-specific questions via Cloudflare Workers AI, streams questions, evaluates answers against a strict JSON schema, grants a verified badge on pass, and enforces an exponentially doubling retake cooldown on failure.
- **User Management & Security** — email/password authentication with bcrypt hashing, short-lived JWT access tokens with rotating `HttpOnly` refresh cookies (`User_Sessions`), Google OAuth 2.0 (state + PKCE), TOTP two-factor authentication, email-verified password reset, and email-confirmed account deletion.
- **Profiles** — customizable username, bio, expertise, Pillow-sanitized avatar uploads (with default SVG avatar), verified badge, and public profile pages.
- **Posts, Feed & Discussions** — long-form posts (create, edit, delete), post and comment likes/unlikes, nested threaded comments and replies (create, edit, delete), and paginated feeds.
- **Friends & Live Presence** — send, accept, decline, cancel, and remove friend connections, mutual connection counts, and real-time online/offline presence indicators over Socket.IO.
- **Real-Time Chat** — direct 1-on-1 conversations over WebSockets with typing indicators, durable per-user read receipts (`message_reads`), unread counts, and graceful reconnect handling.
- **Complete Notification System** — persistent and real-time notifications for creation, update, and deletion actions across posts, comments, likes/unlikes, friendships, chat, account/security settings, API keys, and interview outcomes, with pagination, unread filter, and mark-all-read.
- **Advanced Search** — unified search over posts and users with type, expertise, date-range, and `has_comments` filters, three sort orders (`relevance`, `recent`, `popular`), pagination, and autocomplete suggestions backed.
- **Public API & API Keys** — secured `/api/v1/posts` CRUD endpoints authenticated via `X-API-Key` (SHA-256 hashed keys, prefix display, expiration, revocation), per-user rate limiting, and interactive OpenAPI/Swagger documentation.
- **Internationalization (i18n) & RTL** — full English, French, and Arabic translations with persistent language switching and full right-to-left layout mirroring.
- **Legal & Compliance** — dedicated, accessible Privacy Policy and Terms of Service pages linked from the application.

---

## Instructions

### Prerequisites

| Tool | Version |
|---|---|
| Docker Engine | 24+ |
| Docker Compose | v2 (`docker compose`) |
| GNU Make | any recent version |
| Free host TCP port | `8443` (HTTPS entry point via `nginx`) |

PostgreSQL (`postgres:bookworm`), Python `3.13`, Node `22`, and `nginx` run inside containers—nothing else is required on the host. `nginx` automatically generates a self-signed local TLS certificate with `openssl` (`nginx/conf/ssl.sh`) on first boot and shares it with the backend and frontend containers.

### Configuration

1. Copy the environment template:

   ```bash
   cp .env.example .env
   ```

2. Fill in `.env` (ignored by Git):

   | Variable | Purpose |
   |---|---|
   | `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | PostgreSQL credentials and database name |
   | `DB` | SQLAlchemy connection URL (`postgresql+psycopg://...`; overridden for Docker in `docker-compose.yml`) |
   | `SESSION_SECRET` | Signing key for JWT access and refresh tokens |
   | `TOTP_ENCRYPTION_KEY` | Fernet key used to encrypt TOTP 2FA secrets at rest |
   | `COOKIE_SECURE` | `true` under HTTPS (`https://localhost:8443`), `false` for plain local HTTP |
   | `FRONTEND_URL`, `CORS_ORIGINS` | Allowed frontend origin (e.g., `https://localhost:8443`) |
   | `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_USER`, `EMAIL_PASSWORD` | SMTP credentials for password-reset and account-deletion verification codes |
   | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI` | Google OAuth 2.0 client credentials |
   | `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN` | Cloudflare Workers AI credentials for the verification interview |

3. Generate strong cryptographic keys for `SESSION_SECRET` and `TOTP_ENCRYPTION_KEY`:

   ```bash
   python3 -c "import secrets; print(secrets.token_urlsafe(64))"
   python3 -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"
   ```

### Run (Docker)

```bash
make
```

Open **https://localhost:8443** in Chrome (accept the self-signed local certificate warning on first visit). Alembic migrations (`alembic upgrade head`) run automatically when the `backend` container starts.

| Command | Effect |
|---|---|
| `make` / `make db` | Build images and start `postgresql`, `nginx`, `backend`, and `frontend` in detached mode |
| `make restart` | Restart all running services |
| `make down` | Stop and remove containers |
| `make clean` | Stop containers and remove built images |
| `make fclean` | Stop containers, remove images, and delete volumes (wipes the PostgreSQL database) |
| `make cleans` | Stop containers and prune unused Docker images/volumes |
| `make re` | Run `fclean` followed by `db` for a clean rebuild |

### Optional Mock Data & Testing Utilities

- **Seed a full chat + community dataset** (10 verified users across all 4 fields, 2 read-only test users, friendships, posts, nested comments, likes, chat threads with read receipts, and matching notifications):
  ```bash
  SEED_PASSWORD='your-dev-password' ./seed_chat.sh
  ```
- **Seed the extended database script directly inside the backend container**:
  ```bash
  docker compose -f docker-compose.yml exec -e SEED_PASSWORD='your-dev-password' backend python scripts/seed_all.py
  ```
- **Toggle a user's interview status during local testing**:
  ```bash
  ./change-interview-status.sh <username> <passed|failed|reset>
  ```
- **Public API testing guide**: see [PUBLIC_API_TESTING.md](PUBLIC_API_TESTING.md).

### Manual Run (Without Docker)

```bash
pip install -r requirements.txt
cd backend/app && alembic upgrade head && uvicorn main:socket_app --reload --port 8000
cd frontend && npm install && npm run dev
```

---

## Team Information

All four team members contributed as developers in addition to their coordination responsibilities:

| Login | Role(s) | Responsibilities |
|---|---|---|
| **anel-men** | Project Manager, Tech Lead, Developer | Overall project planning, sprint coordination, architectural decisions, real-time Socket.IO chat and notifications (backend & frontend), posts/feed and interview UI. |
| **ayoakouh** | Product Owner, Developer | Product vision, scope and backlog prioritization, module validation against requirements, AI knowledge interview backend (question generation, evaluation), and friends system (backend & frontend). |
| **abrami** | Code Review Lead, Developer | Pull request reviews, code quality and security verification, Docker/nginx/HTTPS infrastructure, authentication, Google OAuth 2.0, password reset, profiles/avatars, posts/comments backend, i18n and RTL support. |
| **melkess** | Developer | Advanced search (backend & frontend, PostgreSQL FTS/trigram indexes), TOTP 2FA, Public API and API key management, online presence tracking, account deletion flow, interview failure page(failure/cooldown logic), Alembic migrations, and seeding scripts. |

---

## Project Management

- **Work Organization**: Development was divided by vertical feature ownership and executed in iterative phases—(1) infrastructure & authentication, (2) posts, comments, and friends, (3) search, 2FA, and Public API, (4) real-time chat, notifications, and AI interview, and (5) cross-browser testing, security hardening, and polish. Features were built on dedicated branches and merged into `main` via pull requests.
- **Role Coordination**: `anel-men` coordinated timelines, architecture, and technical blockers; `ayoakouh` prioritized the backlog and verified feature acceptance against project goals; `abrami` led code reviews and PR quality checks before merges; `melkess` delivered core modules, database migrations, and integration fixes across backend and frontend.
- **Tools**: Git and GitHub (feature branches, Issues, Pull Requests, merge reviews) and Docker Compose for reproducible environments across all machines.
- **Communication**: A shared Discord server for daily async updates and quick troubleshooting, GitHub PR threads for code-level discussions, and regular sync meetings at phase boundaries to align on API contracts and unblock dependencies.

---

## Technical Stack

| Layer | Technology | Justification |
|---|---|---|
| **Frontend** | React 19.3, TypeScript 6, Vite 8, Tailwind CSS 4, React Router 7 | Typed component architecture suited to feeds, nested discussions, real-time chat, and multi-tab settings; Vite provides fast HMR and Tailwind CSS 4 supports logical RTL utilities cleanly. |
| **Backend** | FastAPI 0.162 (Python 3.13), Uvicorn, Pydantic 2, SlowAPI | High-performance async-capable framework with automatic request/response validation, built-in OpenAPI/Swagger documentation, and straightforward rate limiting in a clean modular monolith. |
| **Database** | PostgreSQL (`postgres:bookworm`) + `pg_trgm` extension | Strong relational integrity (`ON DELETE CASCADE`, unique unordered pairs, check constraints, partial unique indexes) plus native full-text search and trigram fuzzy matching—eliminating the need for a separate search engine. |
| **ORM & Migrations** | SQLAlchemy 2.1 + Alembic 1.20 | Typed declarative models and versioned schema migrations (`0001_initial_schema.py`) so all four developers evolve the schema safely. |
| **Real-Time** | Python Socket.IO 5.18 + `socket.io-client` 4.8 | Per-user and per-conversation rooms, JWT handshake authentication, automatic reconnection, and reliable WebSocket proxying through `nginx`. |
| **Authentication & Security** | `bcrypt`, `PyJWT`, `pyotp`, `cryptography` (Fernet), `segno`, `Pillow`, Google OAuth 2.0 | Industry-standard password hashing, rotating refresh sessions, encrypted TOTP secrets with QR generation, server-side image re-encoding, and OAuth with state + PKCE cookies. |
| **AI Service** | Cloudflare Workers AI (`@cf/meta/llama-3.3-70b-instruct-fp8-fast`) via `httpx` | Server-side LLM inference with structured JSON output and no self-hosted GPU requirement. |
| **i18n & RTL** | Custom React Context + typed dictionaries (`frontend/src/i18n.tsx`) | Zero extra runtime dependency with complete English, French, and Arabic coverage and dynamic `document.documentElement.dir` switching. |
| **Infrastructure** | Docker Compose, `nginx` + `openssl` TLS, GNU `make` | Single-command startup, HTTPS termination and internal TLS, unified origin on port `8443` for REST and WebSockets. |

---

## Database Schema

Verity uses a single PostgreSQL database with **18 tables** managed exclusively through SQLAlchemy 2 models and Alembic ([0001_initial_schema.py](backend/app/migration/versions/0001_initial_schema.py)). All timestamps are timezone-aware UTC (`timestamptz`), and user-owned records cascade on account deletion.

```mermaid
erDiagram
    USERS ||--o{ User_Sessions : "has"
    USERS ||--o| Reset_Pass : "has"
    USERS ||--o| Account_Deletion_Codes : "has"
    USERS ||--o{ API_KEYS : "owns"
    USERS ||--o{ POSTS : "authors"
    USERS ||--o{ POST_LIKES : "likes"
    USERS ||--o{ COMMENTS : "authors"
    USERS ||--o{ COMMENT_LIKES : "likes"
    USERS ||--o{ friendships : "requests/receives"
    USERS ||--o{ conversation_participants : "joins"
    USERS ||--o{ messages : "sends"
    USERS ||--o{ message_reads : "reads"
    USERS ||--o{ notifications : "receives"
    USERS ||--o{ interview_sessions : "takes"

    POSTS ||--o{ POST_LIKES : "has"
    POSTS ||--o{ COMMENTS : "has"
    COMMENTS ||--o{ COMMENTS : "replies"
    COMMENTS ||--o{ COMMENT_LIKES : "has"

    conversations ||--o{ conversation_participants : "includes"
    conversations ||--o{ messages : "contains"
    messages ||--o{ message_reads : "read_by"

    interview_sessions ||--o{ interview_questions : "contains"
    interview_questions ||--o| interview_answers : "answered_by"
```

| Table | Key Fields & Data Types | Constraints & Indexes |
|---|---|---|
| `USERS` | `id` (int PK), `username` (varchar 20), `email` (varchar 255), `password` (varchar 255), `google_id` (varchar 255), `avatar_url` (varchar 500), `expertise` (varchar 40), `bio` (varchar 300), `token` (int), `totp_secret` (varchar 255), `totp_enabled` (bool), `totp_failed_attempts` (int), `totp_locked_until` (timestamptz), `totp_last_used_step` (bigint), `interview_status` (varchar 20), `interview_fail_count` (int), `interview_retry_after` (timestamptz), `interview_last_score` (int), `interview_last_feedback` (json), `interview_last_reason` (text), `created_at` (timestamptz) | Unique `email`, `google_id`, `lower(username)`; check constraints on `interview_status`, `interview_fail_count >= 0`, `interview_last_score` (`0..100`); GIN `pg_trgm` indexes on `username` and `expertise` |
| `User_Sessions` | `id` (varchar 32 PK), `user_id` (FK → `USERS`), `refresh_ver` (int), `prev_ver` (int), `rotated_at` (timestamptz), `created_at` (timestamptz), `expires_at` (timestamptz) | Cascade on user delete; indexed on `user_id`, `expires_at` |
| `Reset_Pass` | `id` (int PK), `user_id` (FK → `USERS`, unique), `hashed` (varchar 255), `expires_at` (timestamptz), `attempts` (int) | One active reset code per user; cascade delete |
| `Account_Deletion_Codes` | `id` (int PK), `user_id` (FK → `USERS`, unique), `hashed` (varchar 255), `expires_at` (timestamptz), `attempts` (int) | One active deletion code per user; cascade delete |
| `API_KEYS` | `id` (int PK), `user_id` (FK → `USERS`), `name` (varchar 100), `key_prefix` (varchar 16), `key_hash` (varchar 64), `created_at` (timestamptz), `last_used_at` (timestamptz), `expires_at` (timestamptz) | Unique index on `key_hash`; cascade delete |
| `POSTS` | `id` (int PK), `author_id` (FK → `USERS`), `content` (varchar 5000), `created_at` (timestamptz), `edited_at` (timestamptz) | GIN full-text (`to_tsvector`) and `pg_trgm` indexes on `content`; cascade delete |
| `POST_LIKES` | `id` (int PK), `post_id` (FK → `POSTS`), `user_id` (FK → `USERS`), `created_at` (timestamptz) | Unique `(post_id, user_id)`; cascade delete |
| `COMMENTS` | `id` (int PK), `post_id` (FK → `POSTS`), `author_id` (FK → `USERS`), `parent_id` (FK → `COMMENTS`, nullable), `content` (varchar 2000), `created_at` (timestamptz), `edited_at` (timestamptz) | Self-referencing `parent_id` for nested replies; cascade delete |
| `COMMENT_LIKES` | `id` (int PK), `comment_id` (FK → `COMMENTS`), `user_id` (FK → `USERS`), `created_at` (timestamptz) | Unique `(comment_id, user_id)`; cascade delete |
| `friendships` | `id` (int PK), `requester_id` (FK → `USERS`), `receiver_id` (FK → `USERS`), `status` (varchar 16), `created_at` (timestamptz), `updated_at` (timestamptz) | Check `requester_id <> receiver_id` and `status IN ('pending','accepted','declined')`; unique unordered pair `(least, greatest)` |
| `conversations` | `id` (int PK), `user_low_id` (FK → `USERS`, SET NULL), `user_high_id` (FK → `USERS`, SET NULL), `created_at` (timestamptz), `updated_at` (timestamptz) | Check `user_low_id < user_high_id`; unique `(user_low_id, user_high_id)` |
| `conversation_participants` | `id` (int PK), `conversation_id` (FK → `conversations`), `user_id` (FK → `USERS`) | Unique `(conversation_id, user_id)`; cascade delete |
| `messages` | `id` (int PK), `conversation_id` (FK → `conversations`), `sender_id` (FK → `USERS`), `content` (text), `is_read` (bool, legacy), `created_at` (timestamptz) | Composite index `(conversation_id, created_at)`; cascade delete |
| `message_reads` | `message_id` (FK → `messages`, PK), `user_id` (FK → `USERS`, PK), `read_at` (timestamptz) | Composite PK `(message_id, user_id)` for per-user read receipts |
| `notifications` | `id` (int PK), `user_id` (FK → `USERS`), `content` (text), `is_read` (bool), `created_at` (timestamptz) | Indexed on `user_id`; cascade delete |
| `interview_sessions` | `id` (int PK), `user_id` (FK → `USERS`), `field` (varchar), `status` (varchar), `started_at` (timestamptz), `finished_at` (timestamptz) | Partial unique index ensuring at most one `in_progress` session per user |
| `interview_questions` | `id` (int PK), `session_id` (FK → `interview_sessions`), `question_text` (text), `order` (int) | Cascade on session delete |
| `interview_answers` | `id` (int PK), `question_id` (FK → `interview_questions`, unique), `answer_text` (text), `submitted_at` (timestamptz) | One answer per question; cascade delete |

---

## Features List

| Feature | Owner(s) | Description |
|---|---|---|
| Registration, login, refresh & logout | abrami | Email/password auth with bcrypt, non-enumerating errors, rotating refresh sessions (`User_Sessions`), and token-version revocation. |
| Google OAuth 2.0 | abrami | Server-side authorization-code flow with state + PKCE cookies, verified-email enforcement, and account linking. |
| Password reset | abrami | Emailed 6-digit one-time code stored hashed with expiration and attempt limits. |
| Two-factor authentication (2FA) | melkess | TOTP enrolment with QR code, encrypted secret storage, second login step, replay protection, and 5-attempt lockout. |
| Profiles & avatar uploads | abrami | Editable username, bio, and expertise; Pillow re-encoded avatar upload with size cap and default avatar; verified badge. |
| Account deletion | melkess | Email confirmation code + 2FA check, cascading deletion of user data and avatar cleanup, plus friend notification. |
| Posts, feed & editing | abrami, anel-men | Create, edit, and delete posts (verified users only) with paginated feeds and author profile links. |
| Likes & nested comments | abrami, anel-men | Post and comment likes/unlikes, threaded replies, comment editing and deletion. |
| AI knowledge interview | ayoakouh (backend), anel-men (frontend) | Field selection, streamed question generation, answer submission, strict JSON AI evaluation, and streamed feedback. |
| Interview failure & read-only gate | ayoakouh, melkess | Dedicated failure page with reasons/feedback, exponentially doubling cooldown, and read-only enforcement until passing. |
| Friends system | ayoakouh | Send, accept, decline, cancel, and remove friendships; incoming/outgoing/friends tabs with mutual connection counts. |
| Real-time chat | anel-men | Direct 1-on-1 conversations over Socket.IO with message history, typing indicators, per-user read receipts, and unread badges. |
| Complete notification system | anel-men, melkess | Persistent and real-time Socket.IO notifications for creation, update, and deletion actions across the platform, with pagination and mark-all-read. |
| Advanced search | melkess | Unified `/search` over posts and users with filters, 3 sort orders, pagination, and `/search/suggest` autocomplete. |
| Online presence | melkess | Live Socket.IO connection tracking exposing friend online/offline status in real time. |
| Public API & API keys | melkess | Secured `/api/v1/posts` CRUD endpoints (`X-API-Key`), key management UI (`/api-keys`), rate limiting, and Swagger docs. |
| i18n (EN/FR/AR) & RTL | abrami | Three complete language dictionaries, persistent switcher, and full RTL layout mirroring for Arabic. |
| Legal pages & HTTPS deployment | abrami, anel-men | Accessible Privacy Policy and Terms of Service pages, Docker Compose stack, and `nginx` TLS reverse proxy. |

---

## Modules

**Point calculation**: **6 Major modules × 2 pts + 8 Minor modules × 1 pt = 20 points** (14 mandatory points + up to 5 bonus points + 1 spare point).

### Major Modules (12 points)

| Module | Pts | Justification | Implementation | Owner(s) |
|---|---|---|---|---|
| **Use a framework for both the frontend and backend** (Web) | 2 | Provides a typed, maintainable foundation so four developers can collaborate safely across a shared API contract. | React 19 + TypeScript SPA (Vite, React Router 7, Tailwind CSS 4) paired with a FastAPI modular monolith (`auth`, `posts`, `friends`, `chat`, `search`, `interview`, `public_api`) using Pydantic v2 and SlowAPI. | all |
| **Real-time features using WebSockets** (Web) | 2 | Live messaging, instant notifications, typing indicators, and friend presence require bidirectional real-time updates. | Python Socket.IO mounted on FastAPI, JWT-authenticated handshake, per-user (`user_<id>`) and conversation rooms, graceful connect/disconnect cleanup, and WebSocket proxying in `nginx`. | anel-men, melkess (presence) |
| **Allow users to interact with other users** (Web) | 2 | Social publishing is built around peer-to-peer interaction rather than isolated posts. | Direct 1-on-1 chat, public user profiles, full friends workflow (request, accept, decline, cancel, remove, list), plus likes and nested comments. | anel-men, ayoakouh, abrami |
| **Public API with API key, rate limiting, docs & ≥5 endpoints** (Web) | 2 | Enables external scripts and integrations to read and manage Verity posts securely using scoped keys. | Five `/api/v1/posts` endpoints (`GET` list, `GET` single, `POST`, `PUT`, `DELETE`) protected by SHA-256 hashed `X-API-Key` credentials, key creation/revocation under `/api-keys`, per-user rate limits, Swagger docs at `/docs`, and [PUBLIC_API_TESTING.md](PUBLIC_API_TESTING.md). | melkess |
| **Standard user management and authentication** (User Management) | 2 | Every protected action and ownership check depends on secure identity and profile management. | Editable profile (username, bio, expertise), Pillow-validated avatar uploads with default avatar, bcrypt passwords, JWT + rotating `HttpOnly` refresh cookies, friends list with live online status, and profile pages. | abrami, melkess |
| **Complete LLM system interface** (Artificial Intelligence) | 2 | The AI knowledge interview is the core differentiator that enforces verified authorship on Verity. | Backend-only Cloudflare Workers AI integration generating 3 domain questions, streaming responses, prompt-injection-resistant JSON-schema evaluation, error/timeout handling (502/503), rate limits, and retake cooldowns. | ayoakouh |

### Minor Modules (8 points)

| Module | Pts | Justification | Implementation | Owner(s) |
|---|---|---|---|---|
| **Use an ORM for the database** (Web) | 1 | Prevents raw SQL drift and enforces schema integrity across parallel feature branches. | SQLAlchemy 2 declarative models with typed relationships, cascades, unique/check constraints, and Alembic migrations. | all (migrations: melkess) |
| **Complete notification system for all creation, update, and deletion actions** (Web) | 1 | Keeps users informed in real time of every social, chat, account, and security mutation. | `notifications` table, `/chat/notifications` paginated & filterable endpoints, live `notification:new` Socket.IO push, covering create/update/delete across posts, comments, likes/unlikes, friends, chat, profile/security, API keys, and interviews. | anel-men, melkess |
| **Advanced search with filters, sorting, and pagination** (Web) | 1 | Readers need fast discovery across verified authors and long-form posts. | `GET /search` (`type`, `expertise`, `date_range`, `has_comments`, `sort`, `page`/`limit`) and `GET /search/suggest`, powered by PostgreSQL full-text and `pg_trgm` GIN indexes. | melkess |
| **Remote authentication with OAuth 2.0** (User Management) | 1 | Reduces onboarding friction while maintaining strong identity verification. | Google OAuth 2.0 authorization-code flow with state + PKCE stored in `HttpOnly` cookies, verified-email check, and `google_id` account linking. | abrami |
| **Complete 2FA system** (User Management) | 1 | Protects verified accounts and published content from credential compromise. | `pyotp` TOTP with Fernet-encrypted secrets, QR code setup (`segno`), temporary-token second login step, replay step tracking, 5-attempt lockout, and disable flow. | melkess |
| **Support for multiple languages (≥3)** (Accessibility & i18n) | 1 | Makes the platform accessible to a multilingual audience. | Custom typed i18n context (`frontend/src/i18n.tsx`) with complete English, French, and Arabic translations and a persistent UI language switcher. | abrami |
| **Right-to-left (RTL) language support** (Accessibility & i18n) | 1 | Proper Arabic UX requires mirrored layout geometry, not just translated strings. | Automatic `documentElement.dir = "rtl"` switching, Arabic typography fallback stack, and CSS logical properties (`ms-`, `me-`, `ps-`, `pe-`, `text-start`) across components. | abrami |
| **Support for additional browsers** (Accessibility & i18n) | 1 | Ensures consistent behavior beyond Chrome for evaluators and end users. | Tested across Google Chrome, Mozilla Firefox, and Microsoft Edge with fixes for TLS/WebSocket handling, clipboard/UUID fallbacks, and RTL font rendering (documented in Known Limitations). | all |

---

## Individual Contributions

### anel-men — Project Manager, Tech Lead, Developer

- **Leadership & Architecture**: Led sprint planning, task coordination, technical architecture decisions, and cross-module integration across frontend and backend.
- **Backend**: Built the real-time chat and notification system—conversations, message history, per-user read receipts (`message_reads`), unread counters, Socket.IO event handlers, live notification pushing, and CUD notification coverage.
- **Frontend**: Implemented the chat interface (`MessagesPage`), notification drawer/list (`NotificationSection`, `NotificationItem`), posts/feed views, and the AI interview user flow.
- **Challenges & Solutions**: Synchronized Socket.IO authentication with the REST JWT/session layer and prevented duplicate messages or stale presence across multiple tabs by using per-user rooms, client-ID deduplication, and explicit disconnect cleanup.

### ayoakouh — Product Owner, Developer

- **Product Ownership**: Defined the product vision for Verity's verified-authorship model, managed feature prioritization, and validated modules against the subject specification.
- **Backend & Frontend (Friends)**: Built the complete friendships lifecycle (send, accept, decline, cancel, remove, incoming/outgoing/friends lists, mutual connection counts) with atomic unique-pair constraints.
- **Backend (AI Interview)**: Implemented the Cloudflare Workers AI interview service—session lifecycle, streamed 3-question generation, answer storage, structured JSON grading, verification gate (`is_user_verified`), failure counters, and exponential cooldowns.
- **Challenges & Solutions**: Handled inconsistent LLM prose/JSON output by enforcing a strict JSON schema, defensively extracting JSON payloads, mapping upstream failures to clean 502/503 responses, and hardening the grading prompt against prompt injection embedded in user answers.

### abrami — Code Review Lead, Developer

- **Code Reviews & Quality**: Led pull request reviews, enforced coding/security standards, and managed merges into `main`.
- **Infrastructure & Backend**: Set up the Docker Compose stack, `nginx` TLS reverse proxy, and core authentication (register, login, refresh sessions, logout, Google OAuth 2.0, password reset), profiles/Pillow avatar uploads, and posts/comments/likes backend.
- **Frontend**: Built authentication pages, profile editing, post composer, legal pages (Privacy Policy & Terms of Service), and the full EN/FR/AR i18n + RTL mirroring system.
- **Challenges & Solutions**: Resolved OAuth redirect and cookie issues behind `nginx` HTTPS (`X-Forwarded-*` headers and `COOKIE_SECURE`), hardened avatar uploads against malicious payloads via Pillow re-encoding and size limits, and eliminated account-enumeration differences in registration responses.

### melkess — Developer

- **Backend & Frontend Modules**: Implemented advanced search (`/search`, `/search/suggest`, PostgreSQL FTS & `pg_trgm` GIN indexes), TOTP 2FA (QR setup, Fernet encryption, replay protection, lockout), Public API (`/api/v1/posts`) and API key management (`/api-keys`), online friend presence, account deletion with email confirmation, and the interview failure page.
- **Database & Tooling**: Maintained Alembic migrations (squashed clean `0001_initial_schema.py`), hardened rate limiting behind `nginx`, and built secure idempotent seeding utilities (`seed_chat.sh`, `seed_all.py`).
- **Challenges & Solutions**: Consolidated diverging migration heads from parallel branches into a clean schema revision, fixed reverse-proxy client IP extraction so SlowAPI rate limits apply per user rather than per proxy, and eliminated concurrency races in likes, sessions, and conversation creation.

---

## Resources

### Classic References

- 42 `ft_transcendence` subject (`en.subject.pdf`)
- React 19 Documentation — <https://react.dev>
- TypeScript Handbook — <https://www.typescriptlang.org/docs/>
- Tailwind CSS v4 Documentation — <https://tailwindcss.com/docs>
- FastAPI Documentation — <https://fastapi.tiangolo.com>
- SQLAlchemy 2.0 Documentation — <https://docs.sqlalchemy.org/en/20/>
- Alembic Documentation — <https://alembic.sqlalchemy.org>
- PostgreSQL Full-Text Search & `pg_trgm` — <https://www.postgresql.org/docs/current/textsearch.html>
- Socket.IO & Python-SocketIO — <https://socket.io/docs/v4/> & <https://python-socketio.readthedocs.io>
- JWT (RFC 7519) — <https://datatracker.ietf.org/doc/html/rfc7519>
- TOTP (RFC 6238) — <https://datatracker.ietf.org/doc/html/rfc6238>
- Google OAuth 2.0 — <https://developers.google.com/identity/protocols/oauth2>
- Cloudflare Workers AI — <https://developers.cloudflare.com/workers-ai/>
- OWASP Authentication Cheat Sheet — <https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html>
- Local Public API Testing Guide — [PUBLIC_API_TESTING.md](PUBLIC_API_TESTING.md)

### AI Usage

In accordance with Chapter I and Chapter VI of the subject, AI coding assistants were used strictly as a productivity and review aid—never as an unreviewed replacement for team understanding:

- **Codebase Audits & Concurrency/Security Review**: Used to inspect race conditions (like toggles, refresh-token rotation, conversation pair creation), verify access-control/verification gates, and audit notification coverage across all CUD endpoints.
- **Internationalization (i18n)**: Assisted in drafting and checking consistency of French and Arabic UI translation strings in `frontend/src/i18n.tsx`, which were then reviewed and adjusted by team members.
- **Seeding Scripts & Documentation**: Assisted in writing and hardening local mock-data seed scripts (`seed_chat.sh`, `backend/app/scripts/seed_all.py`) and structuring project documentation (`README.md`, `PUBLIC_API_TESTING.md`).
- **Verification**: Every architectural decision, database schema design, core module implementation, and AI-assisted edit was reviewed, tested, and owned by the team.

---

## Known Limitations

- **Frontend dev server in Docker**: The `frontend` container runs the Vite dev server behind `nginx` for fast iteration during evaluation rather than a static CDN build.
- **External service dependencies**: The AI interview requires valid Cloudflare Workers AI credentials (returns `503` if unconfigured), and password-reset / account-deletion codes require a working SMTP server.
- **Single-instance presence state**: Online friend tracking is stored in-process in the backend; horizontal scaling across multiple workers would require a shared Redis adapter for Socket.IO.
- **Cross-browser notes (Chrome, Firefox, Edge)**:
  - **Firefox (local TLS & WebSockets)**: Firefox uses its own NSS trust store, so the self-signed certificate on `https://localhost:8443` must be accepted explicitly before Socket.IO WebSocket upgrades succeed (otherwise Socket.IO falls back to HTTP long-polling).
  - **Microsoft Edge (local TLS & Web Crypto)**: Edge uses the OS certificate store and requires accepting or trusting the self-signed certificate on `https://localhost:8443` for `wss://` upgrades and `Secure` cookies; `MessagesPage` also includes a fallback client-ID generator when `crypto.randomUUID` is unavailable.
  - **Firefox & Edge (Arabic RTL typography)**: `frontend/src/index.css` defines an explicit Arabic fallback font stack under `html[dir="rtl"]`, and layout components use CSS logical properties (`ms-`/`me-`/`ps-`/`pe-`/`text-start`) for consistent mirroring across engines.
