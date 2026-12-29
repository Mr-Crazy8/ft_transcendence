*This project has been created as part of the 42 curriculum by abrami, ayoakouh, anel-men, melkess.*

# Verity

## Description

A social network where you earn the right to post. This is our `ft_transcendence`, the last project of the 42 common core.

<picture><source media="(prefers-color-scheme: dark)" srcset="assets/verity-dark.svg"><img src="assets/verity-light.svg" width="100%" alt="An example interview. The AI asks three questions and alice answers them. The AI reads the answers and alice passes. A gold badge appears next to the name, the Write button turns on, and the first post appears."></picture>

You choose your field, and an AI asks you three questions about it. If you pass, you get a badge and you can post, comment, like, add friends and chat. If you fail, you can still read everything, and you try again after 24 hours. The wait doubles each time you fail.

## Instructions

You need Docker with Compose v2, `make`, and port `8443` free.

**1. Get the code and create your settings file:**

```sh
git clone https://github.com/Mr-Crazy8/ft_transcendence.git
cd ft_transcendence
cp .env.example .env
```

**2. Change these lines in `.env`:**

```sh
COOKIE_SECURE=true
FRONTEND_URL=https://localhost:8443
CORS_ORIGINS=https://localhost:8443
```

| Setting | What to put there |
| :-- | :-- |
| `SESSION_SECRET` | The output of `openssl rand -hex 64` |
| `TOTP_ENCRYPTION_KEY` | The output of `openssl rand -base64 32 \| tr '+/' '-_'` |
| `CLOUDFLARE_...` | Your [Workers AI](https://developers.cloudflare.com/workers-ai/) account ID and token, for the interview |
| `EMAIL_...` | An SMTP account, for reset and deletion codes |
| `GOOGLE_...` | Your Google OAuth client, for the Google login |

Every setting needs a value, or the backend does not start. If you don't have one of these accounts, write any text there. Only that feature will not work.

**3. Start it:**

```sh
make
```

Open <https://localhost:8443>. The browser warns you once, because the certificate is made on your own machine.

**4. Fill it with example people and posts** (optional):

```sh
docker compose exec -e SEED_PASSWORD='choose-a-password' backend python scripts/seed_all.py
```

Then log in as `alice@test.com` with the password you chose. The example people have already passed the interview, so you can look around without the AI.

| Command | What it does |
| :-- | :-- |
| `make` | Builds and starts everything |
| `make restart` | Restarts the containers |
| `make down` | Stops and removes the containers |
| `make clean` | Also removes the images |
| `make fclean` | Also **deletes the database** |
| `make re` | `fclean`, then a new start |
| `make cleans` | Also deletes the unused images, volumes and stopped containers of **all your other Docker projects** |

## What it looks like

| Notifications arrive live | Search people and posts |
| :-: | :-: |
| <img src="assets/notifications.webp" width="100%" alt="The notifications page in Verity, with new messages, likes and friend requests"> | <img src="assets/search.webp" width="100%" alt="Search results for the word data, with four people and five posts"> |
| **A failed interview** | **The same app in Arabic** |
| <img src="assets/failed.webp" width="100%" alt="The page after a failed interview, with a countdown to the next try"> | <img src="assets/settings-ar.webp" width="100%" alt="The settings page in Arabic, with the whole layout mirrored from right to left"> |

There is also live chat, nested comments, online status, two-factor login, Google login, a light theme, and a French version.

## How it works

1. **One door:** nginx receives everything on port `8443` over HTTPS. It sends pages to React, and requests to FastAPI.
2. **The interview:** the backend asks Llama 3.3 on Cloudflare for one question at a time, and the words appear as they are written. After the third answer, the AI replies with only pass or fail.
3. **The gate:** the server checks your status before every post, comment, like, friend request and message. Hiding a button is not the protection.
4. **Live updates:** each person has a private Socket.IO room. A message or a notification is saved in PostgreSQL, then sent to that room.

**Use it from your own program:** create a key in Settings, then send it in the `X-API-Key` header.

```sh
curl -k https://localhost:8443/api/v1/posts -H "X-API-Key: YOUR_KEY"
```

There are five endpoints to list, read, create, edit and delete posts. The full list is at <https://localhost:8443/docs>.

## Team Information

| Who | Role and work |
| :-- | :-- |
| **anel-men** | **Project Manager, Tech Lead, Developer**<br>Overall project planning, sprint coordination, architectural decisions, real-time Socket.IO chat and notifications (backend & frontend), posts/feed and interview UI. |
| **ayoakouh** | **Product Owner, Developer**<br>Product vision, scope and backlog prioritization, module validation against requirements, AI knowledge interview backend (question generation, evaluation), and friends system (backend & frontend). |
| **abrami** | **Code Review Lead, Developer**<br>Pull request reviews, code quality and security verification, Docker/nginx/HTTPS infrastructure, authentication, Google OAuth 2.0, password reset, profiles/avatars, posts/comments backend, i18n and RTL support. |
| **melkess** | **Developer**<br>Advanced search (backend & frontend, PostgreSQL FTS/trigram indexes), TOTP 2FA, Public API and API key management, online presence tracking, account deletion flow, interview failure page and waiting time, Alembic migrations, and seeding scripts. |

## Project Management

<details>
<summary>How we organised the work</summary>

- **Work Organization**: Development was divided by vertical feature ownership and executed in iterative phases, (1) infrastructure & authentication, (2) posts, comments, and friends, (3) search, 2FA, and Public API, (4) real-time chat, notifications, and AI interview, and (5) cross-browser testing, security hardening, and polish. Features were built on dedicated branches and merged into `main` via pull requests.
- **Role Coordination**: `anel-men` coordinated timelines, architecture, and technical blockers; `ayoakouh` prioritized the backlog and verified feature acceptance against project goals; `abrami` led code reviews and PR quality checks before merges; `melkess` delivered core modules, database migrations, and integration fixes across backend and frontend.
- **Tools**: Git and GitHub (feature branches, Issues, Pull Requests, merge reviews) and Docker Compose for reproducible environments across all machines.
- **Communication**: A shared Discord server for daily async updates and quick troubleshooting, GitHub PR threads for code-level discussions, and regular sync meetings at phase boundaries to align on API contracts and unblock dependencies.

</details>

## Technical Stack

React, TypeScript and Tailwind CSS in the browser. FastAPI, Socket.IO and PostgreSQL on the server. nginx and Docker Compose around them.

<details>
<summary>Every layer, and why we chose it</summary>

| Layer | What and why |
| :-- | :-- |
| **Frontend** | React 19.3, TypeScript 6, Vite 8, Tailwind CSS 4, React Router 7<br>Typed component architecture suited to feeds, nested discussions, real-time chat, and multi-tab settings; Vite provides fast HMR and Tailwind CSS 4 supports logical RTL utilities cleanly. |
| **Backend** | FastAPI 0.162 (Python 3.13), Uvicorn, Pydantic 2, SlowAPI<br>High-performance async-capable framework with automatic request/response validation, built-in OpenAPI/Swagger documentation, and straightforward rate limiting in a clean modular monolith. |
| **Database** | PostgreSQL (`postgres:bookworm`) + `pg_trgm` extension<br>Strong relational integrity (`ON DELETE CASCADE`, unique unordered pairs, check constraints, partial unique indexes) plus native full-text search and trigram fuzzy matching, eliminating the need for a separate search engine. |
| **ORM & Migrations** | SQLAlchemy 2.1 + Alembic 1.20<br>Typed declarative models and versioned schema migrations (`0001_initial_schema.py`) so all four developers evolve the schema safely. |
| **Real-Time** | Python Socket.IO 5.18 + `socket.io-client` 4.8<br>Per-user and per-conversation rooms, JWT handshake authentication, automatic reconnection, and reliable WebSocket proxying through `nginx`. |
| **Authentication & Security** | `bcrypt`, `PyJWT`, `pyotp`, `cryptography` (Fernet), `segno`, `Pillow`, Google OAuth 2.0<br>Industry-standard password hashing, rotating refresh sessions, encrypted TOTP secrets with QR generation, server-side image re-encoding, and OAuth with state + PKCE cookies. |
| **AI Service** | Cloudflare Workers AI (`@cf/meta/llama-3.3-70b-instruct-fp8-fast`) via `httpx`<br>Server-side LLM inference with structured JSON output and no self-hosted GPU requirement. |
| **i18n & RTL** | Custom React Context + typed dictionaries (`frontend/src/i18n.tsx`)<br>Zero extra runtime dependency with complete English, French, and Arabic coverage and dynamic `document.documentElement.dir` switching. |
| **Infrastructure** | Docker Compose, `nginx` + `openssl` TLS, GNU `make`<br>Single-command startup, HTTPS termination and internal TLS, unified origin on port `8443` for REST and WebSockets. |

</details>

## Database Schema

18 tables in one PostgreSQL database. Deleting an account also deletes what belongs to it.

<details>
<summary>Diagram of the tables</summary>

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

</details>

<details>
<summary>Fields and rules of each table</summary>

| Table | Fields, types and rules |
| :-- | :-- |
| `USERS` | `id` (int PK), `username` (varchar 20), `email` (varchar 255), `password` (varchar 255), `google_id` (varchar 255), `avatar_url` (varchar 500), `expertise` (varchar 40), `bio` (varchar 300), `token` (int), `totp_secret` (varchar 255), `totp_enabled` (bool), `totp_failed_attempts` (int), `totp_locked_until` (timestamptz), `totp_last_used_step` (bigint), `interview_status` (varchar 20), `interview_fail_count` (int), `interview_retry_after` (timestamptz), `interview_last_score` (int), `interview_last_feedback` (json), `interview_last_reason` (text), `created_at` (timestamptz)<br>**Rules:** Unique `email`, `google_id`, `lower(username)`; check constraints on `interview_status`, `interview_fail_count >= 0`, `interview_last_score` (`0..100`); GIN `pg_trgm` indexes on `username` and `expertise` |
| `User_Sessions` | `id` (varchar 32 PK), `user_id` (FK → `USERS`), `refresh_ver` (int), `prev_ver` (int), `rotated_at` (timestamptz), `created_at` (timestamptz), `expires_at` (timestamptz)<br>**Rules:** Cascade on user delete; indexed on `user_id`, `expires_at` |
| `Reset_Pass` | `id` (int PK), `user_id` (FK → `USERS`, unique), `hashed` (varchar 255), `expires_at` (timestamptz), `attempts` (int)<br>**Rules:** One active reset code per user; cascade delete |
| `Account_Deletion_Codes` | `id` (int PK), `user_id` (FK → `USERS`, unique), `hashed` (varchar 255), `expires_at` (timestamptz), `attempts` (int)<br>**Rules:** One active deletion code per user; cascade delete |
| `API_KEYS` | `id` (int PK), `user_id` (FK → `USERS`), `name` (varchar 100), `key_prefix` (varchar 16), `key_hash` (varchar 64), `created_at` (timestamptz), `last_used_at` (timestamptz), `expires_at` (timestamptz)<br>**Rules:** Unique index on `key_hash`; cascade delete |
| `POSTS` | `id` (int PK), `author_id` (FK → `USERS`), `content` (varchar 5000), `created_at` (timestamptz), `edited_at` (timestamptz)<br>**Rules:** GIN full-text (`to_tsvector`) and `pg_trgm` indexes on `content`; cascade delete |
| `POST_LIKES` | `id` (int PK), `post_id` (FK → `POSTS`), `user_id` (FK → `USERS`), `created_at` (timestamptz)<br>**Rules:** Unique `(post_id, user_id)`; cascade delete |
| `COMMENTS` | `id` (int PK), `post_id` (FK → `POSTS`), `author_id` (FK → `USERS`), `parent_id` (FK → `COMMENTS`, nullable), `content` (varchar 2000), `created_at` (timestamptz), `edited_at` (timestamptz)<br>**Rules:** Self-referencing `parent_id` for nested replies; cascade delete |
| `COMMENT_LIKES` | `id` (int PK), `comment_id` (FK → `COMMENTS`), `user_id` (FK → `USERS`), `created_at` (timestamptz)<br>**Rules:** Unique `(comment_id, user_id)`; cascade delete |
| `friendships` | `id` (int PK), `requester_id` (FK → `USERS`), `receiver_id` (FK → `USERS`), `status` (varchar 16), `created_at` (timestamptz), `updated_at` (timestamptz)<br>**Rules:** Check `requester_id <> receiver_id` and `status IN ('pending','accepted','declined')`; unique unordered pair `(least, greatest)` |
| `conversations` | `id` (int PK), `user_low_id` (FK → `USERS`, SET NULL), `user_high_id` (FK → `USERS`, SET NULL), `created_at` (timestamptz), `updated_at` (timestamptz)<br>**Rules:** Check `user_low_id < user_high_id`; unique `(user_low_id, user_high_id)` |
| `conversation_participants` | `id` (int PK), `conversation_id` (FK → `conversations`), `user_id` (FK → `USERS`)<br>**Rules:** Unique `(conversation_id, user_id)`; cascade delete |
| `messages` | `id` (int PK), `conversation_id` (FK → `conversations`), `sender_id` (FK → `USERS`), `content` (text), `is_read` (bool, legacy), `created_at` (timestamptz)<br>**Rules:** Composite index `(conversation_id, created_at)`; cascade delete |
| `message_reads` | `message_id` (FK → `messages`, PK), `user_id` (FK → `USERS`, PK), `read_at` (timestamptz)<br>**Rules:** Composite PK `(message_id, user_id)` for per-user read receipts |
| `notifications` | `id` (int PK), `user_id` (FK → `USERS`), `content` (text), `is_read` (bool), `created_at` (timestamptz)<br>**Rules:** Indexed on `user_id`; cascade delete |
| `interview_sessions` | `id` (int PK), `user_id` (FK → `USERS`), `field` (varchar), `status` (varchar), `started_at` (timestamptz), `finished_at` (timestamptz)<br>**Rules:** Partial unique index ensuring at most one `in_progress` session per user |
| `interview_questions` | `id` (int PK), `session_id` (FK → `interview_sessions`), `question_text` (text), `order` (int)<br>**Rules:** Cascade on session delete |
| `interview_answers` | `id` (int PK), `question_id` (FK → `interview_questions`, unique), `answer_text` (text), `submitted_at` (timestamptz)<br>**Rules:** One answer per question; cascade delete |

</details>

## Features List

<details>
<summary>Every feature, and who built it</summary>

| Feature | What it does, and who built it |
| :-- | :-- |
| **Registration, login, refresh & logout** | Email/password auth with bcrypt, non-enumerating errors, rotating refresh sessions (`User_Sessions`), and token-version revocation.<br>*abrami* |
| **Google OAuth 2.0** | Server-side authorization-code flow with state + PKCE cookies, verified-email enforcement, and account linking.<br>*abrami* |
| **Password reset** | Emailed 6-digit one-time code stored hashed with expiration and attempt limits.<br>*abrami* |
| **Two-factor authentication (2FA)** | TOTP enrolment with QR code, encrypted secret storage, second login step, replay protection, and 5-attempt lockout.<br>*melkess* |
| **Profiles & avatar uploads** | Editable username, bio, and expertise; Pillow re-encoded avatar upload with size cap and default avatar; verified badge.<br>*abrami* |
| **Account deletion** | Email confirmation code + 2FA check, cascading deletion of user data and avatar cleanup, plus friend notification.<br>*melkess* |
| **Posts, feed & editing** | Create, edit, and delete posts (verified users only) with paginated feeds and author profile links.<br>*abrami, anel-men* |
| **Likes & nested comments** | Post and comment likes/unlikes, threaded replies, comment editing and deletion.<br>*abrami, anel-men* |
| **AI knowledge interview** | Field selection, questions that appear word by word, answer submission, and a pass or fail grade from the AI.<br>*ayoakouh (backend), anel-men (frontend)* |
| **Interview failure & read-only gate** | Failure page with a countdown, a waiting time that doubles, and read-only enforcement until passing.<br>*ayoakouh, melkess* |
| **Friends system** | Send, accept, decline, cancel, and remove friendships; incoming/outgoing/friends tabs with mutual connection counts.<br>*ayoakouh* |
| **Real-time chat** | Direct 1-on-1 conversations over Socket.IO with message history, typing indicators, per-user read receipts, and unread badges.<br>*anel-men* |
| **Complete notification system** | Persistent and real-time Socket.IO notifications for creation, update, and deletion actions across the platform, with pagination and mark-all-read.<br>*anel-men, melkess* |
| **Advanced search** | Unified `/search` over posts and users with filters, 3 sort orders, pagination, and `/search/suggest` autocomplete.<br>*melkess* |
| **Online presence** | Live Socket.IO connection tracking exposing friend online/offline status in real time.<br>*melkess* |
| **Public API & API keys** | Secured `/api/v1/posts` CRUD endpoints (`X-API-Key`), key management UI (`/api-keys`), rate limiting, and Swagger docs.<br>*melkess* |
| **i18n (EN/FR/AR) & RTL** | Three complete language dictionaries, persistent switcher, and full RTL layout mirroring for Arabic.<br>*abrami* |
| **Legal pages & HTTPS deployment** | Accessible Privacy Policy and Terms of Service pages, Docker Compose stack, and `nginx` TLS reverse proxy.<br>*abrami, anel-men* |

</details>

## Modules

6 major modules (2 points each) and 8 minor modules (1 point each) make **20 points**. The subject asks for 14.

<details>
<summary>Major modules, 12 points</summary>

| Module | Why, how, and who |
| :-- | :-- |
| **Use a framework for both the frontend and backend**<br>Web, 2 pts | **Why:** Provides a typed, maintainable foundation so four developers can collaborate safely across a shared API contract.<br>**How:** React 19 + TypeScript SPA (Vite, React Router 7, Tailwind CSS 4) paired with a FastAPI modular monolith (`auth`, `posts`, `friends`, `chat`, `search`, `interview`, `public_api`) using Pydantic v2 and SlowAPI.<br>*all* |
| **Real-time features using WebSockets**<br>Web, 2 pts | **Why:** Live messaging, instant notifications, typing indicators, and friend presence require bidirectional real-time updates.<br>**How:** Python Socket.IO mounted on FastAPI, JWT-authenticated handshake, per-user (`user_<id>`) and conversation rooms, graceful connect/disconnect cleanup, and WebSocket proxying in `nginx`.<br>*anel-men, melkess (presence)* |
| **Allow users to interact with other users**<br>Web, 2 pts | **Why:** Social publishing is built around peer-to-peer interaction rather than isolated posts.<br>**How:** Direct 1-on-1 chat, public user profiles, full friends workflow (request, accept, decline, cancel, remove, list), plus likes and nested comments.<br>*anel-men, ayoakouh, abrami* |
| **Public API with API key, rate limiting, docs & ≥5 endpoints**<br>Web, 2 pts | **Why:** Enables external scripts and integrations to read and manage Verity posts securely using scoped keys.<br>**How:** Five `/api/v1/posts` endpoints (`GET` list, `GET` single, `POST`, `PUT`, `DELETE`) protected by SHA-256 hashed `X-API-Key` credentials, key creation/revocation under `/api-keys`, per-user rate limits, and Swagger docs at `/docs`.<br>*melkess* |
| **Standard user management and authentication**<br>User Management, 2 pts | **Why:** Every protected action and ownership check depends on secure identity and profile management.<br>**How:** Editable profile (username, bio, expertise), Pillow-validated avatar uploads with default avatar, bcrypt passwords, JWT + rotating `HttpOnly` refresh cookies, friends list with live online status, and profile pages.<br>*abrami, melkess* |
| **Complete LLM system interface**<br>Artificial Intelligence, 2 pts | **Why:** The AI knowledge interview is the core differentiator that enforces verified authorship on Verity.<br>**How:** Backend-only Cloudflare Workers AI integration generating 3 domain questions, streaming responses, prompt-injection-resistant JSON-schema evaluation, error and timeout handling, rate limits, and retake cooldowns.<br>*ayoakouh* |

</details>

<details>
<summary>Minor modules, 8 points</summary>

| Module | Why, how, and who |
| :-- | :-- |
| **Use an ORM for the database**<br>Web, 1 pt | **Why:** Prevents raw SQL drift and enforces schema integrity across parallel feature branches.<br>**How:** SQLAlchemy 2 declarative models with typed relationships, cascades, unique/check constraints, and Alembic migrations.<br>*all (migrations: melkess)* |
| **Complete notification system for all creation, update, and deletion actions**<br>Web, 1 pt | **Why:** Keeps users informed in real time of every social, chat, account, and security mutation.<br>**How:** `notifications` table, `/chat/notifications` paginated & filterable endpoints, live `notification:new` Socket.IO push, covering create/update/delete across posts, comments, likes/unlikes, friends, chat, profile/security, API keys, and interviews.<br>*anel-men, melkess* |
| **Advanced search with filters, sorting, and pagination**<br>Web, 1 pt | **Why:** Readers need fast discovery across verified authors and long-form posts.<br>**How:** `GET /search` (`type`, `expertise`, `date_range`, `has_comments`, `sort`, `page`/`limit`) and `GET /search/suggest`, powered by PostgreSQL full-text and `pg_trgm` GIN indexes.<br>*melkess* |
| **Remote authentication with OAuth 2.0**<br>User Management, 1 pt | **Why:** Reduces onboarding friction while maintaining strong identity verification.<br>**How:** Google OAuth 2.0 authorization-code flow with state + PKCE stored in `HttpOnly` cookies, verified-email check, and `google_id` account linking.<br>*abrami* |
| **Complete 2FA system**<br>User Management, 1 pt | **Why:** Protects verified accounts and published content from credential compromise.<br>**How:** `pyotp` TOTP with Fernet-encrypted secrets, QR code setup (`segno`), temporary-token second login step, replay step tracking, 5-attempt lockout, and disable flow.<br>*melkess* |
| **Support for multiple languages (≥3)**<br>Accessibility & i18n, 1 pt | **Why:** Makes the platform accessible to a multilingual audience.<br>**How:** Custom typed i18n context (`frontend/src/i18n.tsx`) with complete English, French, and Arabic translations and a persistent UI language switcher.<br>*abrami* |
| **Right-to-left (RTL) language support**<br>Accessibility & i18n, 1 pt | **Why:** Proper Arabic UX requires mirrored layout geometry, not just translated strings.<br>**How:** Automatic `documentElement.dir = "rtl"` switching, Arabic typography fallback stack, and CSS logical properties (`ms-`, `me-`, `ps-`, `pe-`, `text-start`) across components.<br>*abrami* |
| **Support for additional browsers**<br>Accessibility & i18n, 1 pt | **Why:** Ensures consistent behavior beyond Chrome for evaluators and end users.<br>**How:** Tested across Google Chrome, Mozilla Firefox, and Microsoft Edge with fixes for TLS/WebSocket handling, clipboard/UUID fallbacks, and RTL font rendering (documented in Known Limitations).<br>*all* |

</details>

## Individual Contributions

<details>
<summary>What each of us built, and what was hard</summary>

### anel-men: Project Manager, Tech Lead, Developer

- **Leadership & Architecture**: Led sprint planning, task coordination, technical architecture decisions, and cross-module integration across frontend and backend.
- **Backend**: Built the real-time chat and notification system, conversations, message history, per-user read receipts (`message_reads`), unread counters, Socket.IO event handlers, live notification pushing, and CUD notification coverage.
- **Frontend**: Implemented the chat interface (`MessagesPage`), notification drawer/list (`NotificationSection`, `NotificationItem`), posts/feed views, and the AI interview user flow.
- **Challenges & Solutions**: Synchronized Socket.IO authentication with the REST JWT/session layer and prevented duplicate messages or stale presence across multiple tabs by using per-user rooms, client-ID deduplication, and explicit disconnect cleanup.

### ayoakouh: Product Owner, Developer

- **Product Ownership**: Defined the product vision for Verity's verified-authorship model, managed feature prioritization, and validated modules against the subject specification.
- **Backend & Frontend (Friends)**: Built the complete friendships lifecycle (send, accept, decline, cancel, remove, incoming/outgoing/friends lists, mutual connection counts) with atomic unique-pair constraints.
- **Backend (AI Interview)**: Implemented the Cloudflare Workers AI interview service, session lifecycle, streamed 3-question generation, answer storage, structured JSON grading, verification gate (`is_user_verified`), failure counters, and exponential cooldowns.
- **Challenges & Solutions**: Handled inconsistent LLM prose/JSON output by enforcing a strict JSON schema, defensively extracting JSON payloads, mapping upstream failures to clean 502/503 responses, and hardening the grading prompt against prompt injection embedded in user answers.

### abrami: Code Review Lead, Developer

- **Code Reviews & Quality**: Led pull request reviews, enforced coding/security standards, and managed merges into `main`.
- **Infrastructure & Backend**: Set up the Docker Compose stack, `nginx` TLS reverse proxy, and core authentication (register, login, refresh sessions, logout, Google OAuth 2.0, password reset), profiles/Pillow avatar uploads, and posts/comments/likes backend.
- **Frontend**: Built authentication pages, profile editing, post composer, legal pages (Privacy Policy & Terms of Service), and the full EN/FR/AR i18n + RTL mirroring system.
- **Challenges & Solutions**: Resolved OAuth redirect and cookie issues behind `nginx` HTTPS (`X-Forwarded-*` headers and `COOKIE_SECURE`), hardened avatar uploads against malicious payloads via Pillow re-encoding and size limits, and eliminated account-enumeration differences in registration responses.

### melkess: Developer

- **Backend & Frontend Modules**: Implemented advanced search (`/search`, `/search/suggest`, PostgreSQL FTS & `pg_trgm` GIN indexes), TOTP 2FA (QR setup, Fernet encryption, replay protection, lockout), Public API (`/api/v1/posts`) and API key management (`/api-keys`), online friend presence, account deletion with email confirmation, and the interview failure page.
- **Database & Tooling**: Maintained Alembic migrations (squashed clean `0001_initial_schema.py`), hardened rate limiting behind `nginx`, and built secure idempotent seeding utilities (`seed_all.py`).
- **Challenges & Solutions**: Consolidated diverging migration heads from parallel branches into a clean schema revision, fixed reverse-proxy client IP extraction so SlowAPI rate limits apply per user rather than per proxy, and eliminated concurrency races in likes, sessions, and conversation creation.

</details>

## Resources

<details>
<summary>Documentation we used</summary>

- 42 `ft_transcendence` subject
- React 19 Documentation: <https://react.dev>
- TypeScript Handbook: <https://www.typescriptlang.org/docs/>
- Tailwind CSS v4 Documentation: <https://tailwindcss.com/docs>
- FastAPI Documentation: <https://fastapi.tiangolo.com>
- SQLAlchemy 2.0 Documentation: <https://docs.sqlalchemy.org/en/20/>
- Alembic Documentation: <https://alembic.sqlalchemy.org>
- PostgreSQL Full-Text Search & `pg_trgm`: <https://www.postgresql.org/docs/current/textsearch.html>
- Socket.IO & Python-SocketIO: <https://socket.io/docs/v4/> & <https://python-socketio.readthedocs.io>
- JWT (RFC 7519): <https://datatracker.ietf.org/doc/html/rfc7519>
- TOTP (RFC 6238): <https://datatracker.ietf.org/doc/html/rfc6238>
- Google OAuth 2.0: <https://developers.google.com/identity/protocols/oauth2>
- Cloudflare Workers AI: <https://developers.cloudflare.com/workers-ai/>
- OWASP Authentication Cheat Sheet: <https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html>

</details>

### AI Usage

In accordance with Chapter I and Chapter VI of the subject, AI coding assistants were used as a productivity and review aid, never as an unreviewed replacement for team understanding:

- **Codebase Audits & Concurrency/Security Review**: Used to inspect race conditions (like toggles, refresh-token rotation, conversation pair creation), verify access-control/verification gates, and audit notification coverage across all CUD endpoints.
- **Internationalization (i18n)**: Assisted in drafting and checking consistency of French and Arabic UI translation strings in `frontend/src/i18n.tsx`, which were then reviewed and adjusted by team members.
- **Seeding Scripts & Documentation**: Assisted in writing and hardening local mock-data seed scripts (`backend/app/scripts/seed_all.py`) and structuring project documentation (`README.md`).
- **Verification**: Every architectural decision, database schema design, core module implementation, and AI-assisted edit was reviewed, tested, and owned by the team.

## Known Limitations

- **Development server:** the `frontend` container runs the Vite development server, not a finished build.
- **Outside services:** the interview needs Cloudflare, and the email codes need an SMTP server.
- **One backend only:** the list of people online lives in the memory of the backend, so a second copy would not see it.
- **Firefox and Edge:** accept the certificate at <https://localhost:8443> first, or live updates cannot connect.
