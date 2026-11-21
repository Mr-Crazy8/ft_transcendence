# Hand-off — Chat module done, frontend pages next

**Date:** 2026-11-20
**Branch:** `anel-men`
**HEAD:** `3d8a6afa` "editing the Makefile"
**State:** working tree clean, local == `origin/anel-men`
**Companion doc:** `THE_REST_OF_THE_FRONT.md` — the plan for the remaining pages.

---

## TL;DR

- **Backend chat + notification contract:** ✅ complete (unchanged since the previous hand-off).
- **Frontend chat + notifications:** ✅ **done and green.** The old mock version is gone; `App.tsx`, the conversation components, and `NotificationSection`/`NotificationItem` all talk to the real API and socket.
- **`npx tsc -b` exits 0** for the whole `frontend/`.
- **`Makefile`:** ✅ fixed — boots `uvicorn app.main:socket_app` (verified it resolves to a `socketio.ASGIApp`).
- **Next work:** the remaining **frontend pages** (Feed, Explore, Create Post, Post Detail, AI verification flow, 404), **frontend-only with mock data**. Full plan in `THE_REST_OF_THE_FRONT.md`.
- **Backend `posts` / `friends` / `interview` modules exist but contain only 0-byte stubs** — they are the teammate's job. No posts/interview API is callable yet.

---

## What changed since the previous hand-off

| Area | Before | Now |
|---|---|---|
| `App.tsx` | mock data, TDZ crash on conversation click, wrong socket key | real `/auth/me`, real conversations/messages, `conversation_id` snake_case, socket listeners registered + cleaned up |
| `ConversationItem` / `ConversationListPane` | filtered `mockConversations` | render real `ConversationResponse`, real search |
| `NotificationSection` / `NotificationItem` | `mockNotifications` (ReferenceError) | fetch `chatApi.fetchNotifications()`, click-to-mark-read, split by age |
| `utils/datetime.ts` | absent | added (`parseServerDate` — backend stores naive UTC, frontend appends `Z`) |
| `Makefile` | `app.main:app` (Socket.IO not mounted) | `app.main:socket_app` |
| Build | `tsc` failed | `tsc -b` exits **0** |

Commits: `559664ca` → `0bbe7d6c` → `7e59924d` → `3026dd5b` → `5e68f25e` → `3d8a6afa`.

---

## Verified facts (re-checked before this hand-off)

- `import app.main` with `init_db` stubbed gives `socket_app -> ASGIApp`, callable, `isinstance(..., socketio.ASGIApp) == True`.
  - The real import needs Postgres because `app/main.py:13` calls `init_db()` at module import. That is expected; the DB cannot start on this machine because `docker-compose.yml` binds its volume to the Codespace path `/home/anel-men/data/Posrgres`.
- `cd frontend && npx tsc -b` → exit **0**.
- `frontend/src/App.tsx` still contains a large commented-out mock `App` at the bottom (lines ~198–297). Harmless, but worth deleting when convenient.

---

## Backend — done (previous session, unchanged)

`backend/app/modules/chat/`:

- `models.py` — `Conversation` (+ `last_message` property), `ConversationParticipant` (+ `username`), `Message.is_read`.
- `schemas.py` — `ConversationParticipantResponse.username`, `ConversationResponse.last_message`, `ConversationResponse.unread_count`.
- `service.py` — `MessageService.mark_read`, `MessageService.unread_count`.
- `router.py` — enriched `GET /chat/conversations`, `GET /chat/conversations/{id}`, `GET /chat/conversations/{id}/messages` (marks read), `GET /chat/notifications`, `POST /chat/notifications/{id}/read`.
- `socket_handlers.py` — `message:new` payload carries `sender_username`; creates a notification per other participant.

### Required database migration

`Message.is_read` is a new column and `create_all()` does **not** alter existing tables. Run once:

```bash
docker exec -it ft_transcendence-postgresql-1 psql -U TEST -d testdb \
  -c "ALTER TABLE messages ADD COLUMN IF NOT EXISTS is_read BOOLEAN NOT NULL DEFAULT FALSE;"
```

(If the DB is recreated from scratch, `create_all()` handles it.)

### Backend run command

```bash
cd backend && uv run uvicorn app.main:socket_app --reload --port 22005
```

Use `socket_app`, **not** `app.main:app` — otherwise the Socket.IO endpoint at `/sockets` is not mounted.

---

## Backend — NOT done (teammate)

`backend/app/modules/` contains three **empty** module skeletons (every file 0 bytes, committed in `6d49d97a`):

- `posts/` — needed by Feed, Explore, Create Post, Post Detail.
- `interview/` — needed by the AI verification flow.
- `friends/` — needed by Connections (not in this phase).

`app/main.py` does **not** import or include any of them yet. Proposed endpoint seams are listed in `THE_REST_OF_THE_FRONT.md` §13.

---

## Frontend — the pages phase

See **`THE_REST_OF_THE_FRONT.md`** for the full spec: design tokens, shared component catalog, per-page breakdown, mock data model, hash router, and build order.

Short version:

1. Foundation: add Google Fonts to `frontend/index.html`; add the `@theme` token block to `frontend/src/index.css`; delete the unused `frontend/src/App.css`.
2. Build shared atoms in `src/components/ui/`, then `layout/`, `post/`, `discussion/`.
3. Build pages in order: **Feed → Post Detail → Create Post → Explore → Interview → Pending → Success → 404**.
4. Integrate with a tiny **hash router** in `src/router.ts` + `App.tsx` (no new dependency).
5. `npx tsc -b` after **every** page; final gate `npm run build`.
6. **Frontend-only, mock data** until the teammate's modules land. Only page files change when the API arrives.

### Already-working integration points (do not break)

- `frontend/src/api/client.ts` — `fetch` wrapper, `credentials: 'include'`, `BASE_URL '/api'`.
- `frontend/src/api/socket.ts` — `io('/', { path: '/sockets', withCredentials: true })`.
- `frontend/src/api/chatApi.ts` — chat/notification calls.
- `frontend/src/components/ui/TopNavbar.tsx`, `Sidebar.tsx` — the app shell used by app-shell pages.
- `frontend/src/App.tsx` — owns `TopNavbar` + `Sidebar` + the chat/notification effects; it is the integration point for the new router.

---

## Test tooling (backend) — replacements provided, still not applied

The three root scripts are still the **broken originals**:

- `mint_cookies.py` — imports non-existent `create_session`/`authenticate`; calls `/auth/register` (real endpoint is `POST /users`); logs in with `username` (login needs `email` + RSA envelope).
- `user_a.py` / `user_b.py` — never send the `Session` cookie (`connect` returns `False`); listen for `message_new` instead of `message:new`; pass `path=` (parameter is `socketio_path=` in python-socketio 5.17.0 → `TypeError`).

Verified replacements were written in the previous session (syntax + imports checked, tables register). They talk straight to the DB (`hash_pass` + `make_token`), so they need no HTTP and no RSA envelope. Paste them when you want to test the socket + notifications end-to-end:

- `mint_cookies.py` — creates `alice`/`bob`, the alice↔bob conversation, and writes `alice_cookie.txt`, `bob_cookie.txt`, `conversation_id.txt`.
- `user_a.py` / `user_b.py` — connect with `headers={"Cookie": f"Session={TOKEN}"}`, `socketio_path="/sockets"`, listen on `message:new` / `notification:new`.
- Add to `.gitignore`: `*_cookie.txt`, `conversation_id.txt`, `__pycache__/`, `*.pyc`.

---

## How to test in the browser (frontend + backend, mock-free chat)

There is no login page yet; inject the `Session` cookie once.

1. Backend: `make backend` (port **22005**). Frontend: `make frontend` → Vite prints the URL (default **5173**; the Makefile banner saying 3000 is stale).
2. DevTools → Application → Cookies → `http://localhost:5173`: add `Session` = contents of `alice_cookie.txt`, path `/`. Reload.
   - The cookie must live on the **Vite origin** (5173), not 22005 — Vite proxies `/api` and `/sockets` to the backend.
3. Check: `auth/me` → 200; `/sockets/?EIO=4&transport=websocket` → 101; console logs the connect message.
4. Two identities: normal window = alice, incognito = bob (paste `bob_cookie.txt`).
5. Send a message → appears instantly both sides; the other user's Notifications tab shows "New message from …". Clicking it marks read.

Troubleshooting:

| Symptom | Cause | Fix |
|---|---|---|
| `/api/auth/me` 401 | cookie on wrong origin / name / path | set `Session` on `localhost:5173`, path `/` |
| socket 404 | started as `app.main:app` | `make stop-backend && make backend` |
| messages empty | no conversation, or wrong user | run `mint_cookies.py`; confirm `/auth/me` |
| times off | naive UTC | handled by `parseServerDate` |

---

## Still open (not this phase)

| Item | State | Notes |
|---|---|---|
| `UserRead` security | ⬜ | `backend/app/modules/auth/schemas.py` still returns the bcrypt `password` hash |
| Login UI | ⬜ | RSA-OAEP envelope; contract below |
| CORS for Codespaces | ⬜ | `socket_manager.py` should allow the `*.app.github.dev` origin (or `"*"` for dev) |
| `.pyc` churn | ⬜ | backend `__pycache__/*.pyc` are tracked in git; add ignore rules |

### Login UI contract (for later)

- `GET /crypto/public-key` → PEM (`text/plain`).
- `importKey("spki", der, { name: "RSA-OAEP", hash: "SHA-256" }, false, ["encrypt"])`, encrypt `JSON.stringify({ email, password })`, base64 it.
- `POST /auth/login` with `{ "blob": "<base64>" }`.
- Registration is `POST /users` with `{ username, email, password }`.
- `GET /auth/me` for the session; `POST /auth/logout` for logout.

---

## Repository hygiene notes

- Backend `__pycache__/*.pyc` files are **tracked**; running the backend churns them. Add to `.gitignore`: `__pycache__/` and `*.pyc`.
- `docker-compose.yml` volume is bound to `/home/anel-men/data/Posrgres`, so Postgres only starts inside the Codespace.
- `frontend_nextjs_backup/` is a leftover Next.js copy; the live app is Vite in `frontend/`.
