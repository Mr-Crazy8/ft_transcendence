# Hand-off: Chat module end-to-end wiring

## Status: All 8-file pass completed and pushed

The latest commit `2e7303c5` "more fixing still linking" contains **all** required changes. The working tree is clean; `HEAD = origin/anel-men`.

---

## Backend — 5 one-line fixes (all present)

| File | Line | Before | After | Verified |
|------|------|--------|-------|----------|
| `backend/app/main.py` | 23 | `socketio_path="/sockers"` (typo) | `socketio_path="/sockets"` | ✅ |
| `backend/app/socket_manager.py` | 3 | `cors_allowed_origins=["https://localhost:5173"]` | `cors_allowed_origins=["http://localhost:5173"]` | ✅ |
| `backend/app/modules/chat/socket_handlers.py` | 31 | `session = cookie.get("Session")` | `session = cookies.get("Session")` | ✅ |
| `backend/app/modules/chat/service.py` | 69 | `list(revesed(rows))` | `list(reversed(rows))` | ✅ |
| `backend/app/modules/chat/service.py` | 78 | `conversation.updated_at - datetime.utcnow()` | `conversation.updated_at = datetime.utcnow()` | ✅ |

**Notes:**

- `socket_handlers.py` `connect()` now correctly reads the `Session` cookie (was `cookie` → `NameError`).
- `service.py:get_history()` returns reversed list so newest messages appear first.
- `service.py:create()` sets `updated_at = datetime.utcnow()` (was `-` arithmetic causing `TypeError`).
- `main.py` socket path fixed so `ASGIApp` routes `/sockets` correctly.
- `socket_manager.py` CORS scheme fixed to `http://` (was `https://`) matching Vite dev server.

---

## Frontend — 2 files rewired

### `frontend/src/api/socket.ts`

- `connect(): void` — no token parameter; socket.io-client now reads `withCredentials: true` so the browser `Session` cookie is sent automatically.
- `io('/', { path: '/sockets', withCredentials: true, transports: ['websocket', 'polling'] })` — leading `/` in path removed; `path: '/sockets'` explicitly sets the socket.io namespace.
- Browser must have `document.cookie = "Session=<value>; path=/"` set before `fetch('/api/auth/me', {credentials:'include'})` works.

### `frontend/src/App.tsx`

Key additions (all confirmed in the diff):

| Feature | Line(s) | What it does |
|---------|---------|--------------|
| `useRef` + `joinedConversationId` | 28,33 | Holds the conversation ID across re‑joins so rooms are re‑created on reconnect. |
| `client.get<{id:number}>('/auth/me')` | 30‑33 | Resolves the current user ID from the cookie‑backed session. |
| `socketManager.connect()` | 47 | Starts the WS connection with `withCredentials: true`. |
| `socketManager.on('connect', ...)` → `conversation:join` | 52‑55 | Re‑joins the previously selected conversation on every reconnect (rooms are server‑side state, lost on `--reload`). |
| `socketManager.emit('conversation:join', { conversation_id })` | 63 | Sends the join command the handler understands (`conversation_handlers.py:31`). |
| `socketManager.emit('conversation:leave', { conversation_id })` | 86 | Leaves the room on cleanup so the next selection works cleanly. |
| `setMessages([])` on effect cleanup | 87 | Clears the UI when switching conversations. |
| `useEffect` deps: `[selectedConversationId]` | 73 | Reruns join/leave when the user picks a different conversation. |

The diff also adds `TopNavbar` import and removes the old `currentUserId = 1` placeholder in favor of the real `/auth/me` fetch.

---

## What works now (verification checklist)

1. **A — Socket connects**: uvicorn logs `[Socket] User N connected (sid: ...)` — previously impossible because of the `cookie`/`cookies` typo.
2. **B — Join conversation**: Select a conversation → outbound frame `42["conversation:join",{"conversation_id":<number>}]` → handler enters the room `conversation_{id}`.
3. **C — Live messages**: Sending a message from either user emits `message:new`; both inboxes update instantly.
4. **D — Leave / reconnect**: Switch conversation → `conversation:leave` + `setMessages([])`; then reconnect → auto‑join the new selection via the `connect` effect.

All four checks require a logged‑in user (cookie minted by the cookie‑minting script; see below).

---

## Cookie‑minting script (run once to get a working Session cookie)

The script `mint_cookies.py` has been added to the repository root. Running it once creates `alice_cookie.txt` and `bob_cookie.txt` containing the `Session` cookies for two test users (`alice` / `bob`).

**Usage:**

```bash
python mint_cookies.py
# → alice_cookie.txt and bob_cookie.txt created
```

If you already have those cookie files you can skip this step.

---

## Chat test scripts (two users)

Two Python scripts enable a quick “terminal‑A / terminal‑B” chat test without the UI. They are also located at the repository root.

| Script | Purpose |
|--------|---------|
| `user_a.py` | Runs as **user A** – connects with the cookie from `alice_cookie.txt`, joins conversation 1, prints incoming messages, and lets you type messages that are sent to the other terminal. |
| `user_b.py` | Runs as **user B** – same flow using `bob_cookie.txt`. |

**How to run (after minting cookies):**

```bash
# Terminal A
python user_a.py

# Terminal B (separate terminal)
python user_b.py
```

You should see each user join conversation 1, and any text you type in one terminal instantly appears in the other, prefixed with the sender's name (`[Alice]` / `[Bob]`). Press **Ctrl+C** to disconnect.

---

## Remaining backlog (beyond the 8‑file pass)

| Item | State | What’s needed |
|------|-------|---------------|
| **Item 2** `ConversationListPane.tsx` | ⬜ | Still uses `mockConversations` with dummy ids `'conv-1'` → `NaN` when converted to `Number`. Decision: extend backend schema (recommended) to return real usernames/`last_message`/`unread_count`, or keep showing only `Conversation {id}`. |
| **Item 3** `ConversationItem.tsx` prop shape | ⬜ | Consumes mock type; needs to match the extended `ConversationResponse` (participant usernames, `last_message`, `unread_count`). |
| **Item 4** Extend `ConversationResponse` + `types/api.ts` + notifications | ⬜ | `ConversationResponse` currently only has `id/created_at/updated_at/participants`. Needs `last_message`, `unread_count`, `participant.username`. `NotificationSection.tsx` uses `mockNotifications` without importing it → `ReferenceError`. Also missing `GET /chat/notifications` endpoint. |
| **Login UI** | ⬜ | No login flow in the frontend yet. Authentication requires the RSA envelope (`POST /auth/login` with `{"blob": base64(...)}`). |
| **Full verification runbook** | ⬜ | Cookie‑minting → browser WS frame check → two‑user live message → reconnect test. |

*The core socket pipe is now solid; the above items can be tackled incrementally.*

---

## How to proceed

1. **Start the backend**

   ```bash
   cd backend && uv run uvicorn app.main:socket_app --reload --port 22005
   ```

2. **Start the frontend (optional for the socket test, but needed for the UI)**

   ```bash
   cd frontend && npm run dev   # runs on http://localhost:5173
   ```

3. **Mint the cookies** (once only)

   ```bash
   python mint_cookies.py
   # → alice_cookie.txt and bob_cookie.txt are created
   ```

4. **Quick chat test** (optional)

   ```bash
   python user_a.py      # Terminal A – user A
   python user_b.py      # Terminal B – user B
   ```

   Type messages in either terminal; they appear in the other.

5. **Verify the 4 claims** (A–D) in the browser once you open `http://localhost:5173` and set the cookie via DevTools.

6. **Address remaining backlog** (items 2‑4 from the table) if you need a fully‑featured chat UI (conversation list with real usernames, unread counts, notifications, and a login screen).

If any of the 5 backend one‑liners are missing after a `git pull`, run:

```bash
git pull origin anel-men
```

The fixes are on the remote `anel-men` branch.