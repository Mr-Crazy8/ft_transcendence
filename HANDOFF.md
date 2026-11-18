# Hand-off — Chat module: backend complete, frontend pending

**Date:** 2026-11-18
**Branch:** `anel-men`
**HEAD:** `345cdaba` "just importet notify_user"
**State:** working tree clean, local == `origin/anel-men`

---

## TL;DR

The backend chat + notification data contract is now complete and every chat module
parses cleanly (`ast.parse` passes for all five files).

**The frontend is still the old mock version and does not run.** The browser app
crashes on load and again when a conversation is clicked. The next work is
frontend-only, starting with the two files listed under **Next step**.

No frontend fixes from this session have been applied yet.

---

## Backend — completed in this session

| Commit | Message | What it did |
|--------|---------|-------------|
| `567c198e` | linking problems | First `router.py` rewrite (had syntax typos) |
| `ed157b18` | fixing same syntax errrors | Fixed `conversations`, `db,`, `participants=`, `):` |
| `b3053d13` | adding more column | Added `last_message`, `username`, `Message.is_read` (had a syntax error) |
| `7f0747e3` | editing on the back-end to fit the front-end | Fixed `User` import, `order_by`, `=` on relationship; added schema fields |
| `7e5b6a65` | new element in the service part | Added `MessageService.mark_read` / `unread_count` (param typo) |
| `4b635a60` | new element in the service part-2 | Renamed `conversation` → `conversation_id` in `mark_read` |
| `beee7be2` | more linking | `sender_username`, notification loop, frontend types/API |
| `345cdaba` | just importet notify_user | Added `notify_user` to the `socket_handlers` import |

### Final backend state

**`backend/app/modules/chat/models.py`**
- `from app.database import Base, User`
- `Conversation.messages` has `order_by="Message.id"`
- `Conversation.last_message` property
- `ConversationParticipant.user` relationship + `username` property
- `Message.is_read` column (`Boolean`, default `False`, `nullable=False`)

**`backend/app/modules/chat/schemas.py`**
- `ConversationParticipantResponse.username: str`
- `ConversationResponse.last_message: str | None = None`
- `ConversationResponse.unread_count: int = 0`

**`backend/app/modules/chat/service.py`**
- `from sqlalchemy import select, func, update`
- `MessageService.mark_read(db, conversation_id, user_id)`
- `MessageService.unread_count(db, conversation_id, user_id)`

**`backend/app/modules/chat/router.py`**
- `GET /chat/conversations` returns enriched `ConversationResponse` (names, last message, unread count)
- `GET /chat/conversations/{id}` same enrichment
- `GET /chat/conversations/{id}/messages` calls `MessageService.mark_read(...)`
- `GET /chat/notifications` (new)
- `POST /chat/conversations` returns the enriched response
- `POST /chat/notifications/{id}/read` unchanged

**`backend/app/modules/chat/socket_handlers.py`**
- Imports `select`, `ConversationParticipant`, `notify_user`
- `message:new` payload includes `sender_username`
- After broadcasting a message, creates a notification for every other participant

---

## Required database migration

`Message.is_read` is a new column. `Base.metadata.create_all()` does **not** alter
existing tables, so run this once against the running Postgres:

```bash
docker exec -it ft_transcendence-postgresql-1 psql -U TEST -d testdb \
  -c "ALTER TABLE messages ADD COLUMN IF NOT EXISTS is_read BOOLEAN NOT NULL DEFAULT FALSE;"
```

Adjust the container name if yours differs (`docker ps`).

If the database is recreated from scratch, `create_all()` creates the column and
the `ALTER` is unnecessary.

---

## Backend verification

```bash
cd backend
uv run python -c "from app.main import socket_app; print('import ok')"
```

Then, with a valid `Session` cookie:

```bash
curl -b "Session=<cookie>" http://localhost:22005/chat/conversations
```

Start the app with the Socket.IO wrapper, **not** the raw FastAPI app:

```bash
cd backend && uv run uvicorn app.main:socket_app --reload --port 22005
```

---

## Frontend — still broken (unchanged)

These are the exact remaining blockers. Line numbers are from HEAD `345cdaba`.

| # | File:line | Problem | Effect |
|---|-----------|---------|--------|
| 1 | `frontend/src/components/NotificationSection.tsx:22` | uses `mockNotifications`, never imported | `ReferenceError` on load (default tab is notifications) |
| 2 | `frontend/src/App.tsx:73` | `Number(selectedConversation)`; the variable is declared at line 91 | `ReferenceError` (TDZ) when a conversation is clicked |
| 3 | `frontend/src/App.tsx:76` | emits `{ conversationId }`, backend reads `conversation_id` | join is silently ignored, no live messages |
| 4 | `frontend/src/App.tsx:23` | `useState<string>('')` for the conversation id | mock ids (`conv-1`) become `NaN` |
| 5 | `frontend/src/components/chat/ConversationListPane.tsx:5,18` | still filters `mockConversations`; `chatApi` imported but unused | real conversations never render; `tsc` fails on unused import |
| 6 | `frontend/src/components/chat/ConversationItem.tsx:1` | imports the mock `Conversation` type | prop shape does not match real data |
| 7 | `Makefile:6` | `uvicorn app.main:app` | Socket.IO is not mounted; must be `app.main:socket_app` |

---

## Next step (code already provided, NOT applied)

Two full file replacements were written in the previous session. They have not
been committed. Apply them first.

### `frontend/src/components/chat/ConversationItem.tsx`

```tsx
import Avatar from "../ui/Avatar"


type ConversationItemProps = {
    name: string
    lastMessage: string | null
    unreadCount: number
    updatedAt: string
    isSelected: boolean
    onSelect: () => void
}


export default function ConversationItem({ name, lastMessage, unreadCount, updatedAt, isSelected, onSelect } : ConversationItemProps) {
    return (
        <div
            onClick={onSelect}
            className={`
                flex items-center gap-3 p-3 rounded-lg cursor-pointer
                ${isSelected ? "bg-[#1e2029] border border-[#3F404E]" : "hover:bg-[#1a1b23]"}
                transition-colors`}
        >
            <Avatar name={name} size="w-10 h-10" />
            <div className="flex-1 min-w-0">
                <div className="flex justify-between items-center mb-0.5">
                    <span className="text-sm font-medium text-[#F4F4F7]">{name}</span>
                    <span className={`text-xs ${isSelected ? "text-[#9E9EA7]" : "text-[#5D5E6B]"}`}>
                        {updatedAt}
                    </span>
                </div>
                <p className={`text-xs truncate ${isSelected ? "text-[#9E9EA7]" : "text-[#5D5E6B]"}`}>
                    {lastMessage ?? "No messages yet"}
                </p>
            </div>
            {unreadCount > 0 && (
                <div className="w-5 h-5 rounded-full bg-[#6C63FF] text-white text-[10px] font-semibold flex items-center justify-center">
                    {unreadCount}
                </div>
            )}
        </div>
    )
}
```

### `frontend/src/components/chat/ConversationListPane.tsx`

```tsx
import { useState } from "react"
import ConversationItem from "./ConversationItem"
import type { ConversationResponse } from "../../types/api"

type ConversationListPaneProps = {
    conversations: ConversationResponse[]
    currentUserId: number | null
    selectedConversationId: number | null
    onSelectConversation: (id: number) => void
}

function conversationName(conversation: ConversationResponse, currentUserId: number | null) {
    const others = conversation.participants.filter((p) => p.user_id !== currentUserId)
    const names = others.map((p) => p.username).filter(Boolean)
    return names.length > 0 ? names.join(", ") : `Conversation ${conversation.id}`
}

export default function ConversationListPane({ conversations, currentUserId, selectedConversationId, onSelectConversation } : ConversationListPaneProps) {
    const [searchQuery, setSearchQuery] = useState('')

    const filteredConversations = conversations.filter((conversation) =>
        conversationName(conversation, currentUserId).toLowerCase().includes(searchQuery.toLowerCase())
    )

    return (
        <div className="flex flex-col h-full bg-[#14151C] border-r border-[#2a2b35] p-4">
            <div className="mb-4">
                <input
                    type="text"
                    placeholder="Search conversations..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full px-3 py-2 rounded-md bg-[#1a1b22] border border-[#2a2b35] text-sm text-[#F4F4F7] placeholder-[#5D5E6B] focus:outline-none focus:border-[#6C63FF]"
                />
            </div>
            <div className="flex-1 overflow-y-auto space-y-1">
                {filteredConversations.map((conversation) => (
                    <ConversationItem
                        key={conversation.id}
                        name={conversationName(conversation, currentUserId)}
                        lastMessage={conversation.last_message}
                        unreadCount={conversation.unread_count}
                        updatedAt={new Date(conversation.updated_at).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
                        isSelected={selectedConversationId === conversation.id}
                        onSelect={() => onSelectConversation(conversation.id)}
                    />
                ))}
                {filteredConversations.length === 0 && (
                    <div className="text-center text-xs text-[#5D5E6B] py-8">
                        No conversation found
                    </div>
                )}
            </div>
        </div>
    )
}
```

After these two files, `App.tsx` will not compile because the pane props changed.
The next piece must be applied before running `npm run build`.

---

## Remaining frontend work after that

### `frontend/src/App.tsx`

- `selectedConversationId`: `useState<number | null>(null)`
- Remove `Number(selectedConversation)`; use `selectedConversationId` directly
- Emit `{ conversation_id: selectedConversationId }` (snake_case)
- Pass to the pane:
  - `conversations`
  - `currentUserId`
  - `selectedConversationId`
  - `onSelectConversation`
- Filter messages with `msg.conversation_id === selectedConversationId`
- Header should show the other participant's `username`
- Socket effect: register `message:new`, `notification:new`, `connect`; clean up with `off(...)` before `disconnect()`
- Add login gate (see below); `currentUserId` should come from `/auth/me`

### `frontend/src/components/NotificationSection.tsx`

- Remove `mockNotifications`
- Fetch `chatApi.fetchNotifications()` on mount
- Use `NotificationResponse` (`id`, `user_id`, `content`, `is_read`, `created_at`)
- `NotificationItem` needs an optional `onClick` to call `chatApi.markNotificationAsRead(id)`
- Split by age once (the old code rendered the same items in both sections)

### `Makefile`

```make
BACKEND_CMD := cd backend && uv run uvicorn app.main:socket_app --reload --port 22005
```

Also update the `pkill` patterns and the stale `next dev` / port-3000 comments.

---

## Still to build / fix

| Item | State | Notes |
|------|-------|-------|
| `types/api.ts` + `chatApi.ts` | ✅ done | `username`, `last_message`, `unread_count`, `fetchNotifications` |
| `ConversationItem` / `ConversationListPane` | ⬜ | full code above |
| `App.tsx` | ⬜ | TDZ, join key, numeric ids, real data, login gate |
| `NotificationSection` / `NotificationItem` | ⬜ | real endpoint + click-to-read |
| Login UI | ⬜ | RSA-OAEP envelope; see below |
| `mint_cookies.py` | ❌ broken | imports `create_session`/`authenticate`, `sqlmodel`, `asym_utils`; posts `/auth/register`; logs in with `username` |
| `user_a.py` / `user_b.py` | ❌ broken | cookie read but never sent (`headers={"Cookie": ...}` missing); listens for `message_new` instead of `message:new` |
| `Makefile` | ⬜ | must use `socket_app` |
| CORS for Codespaces | ⬜ | currently only `http://localhost:5173` |
| `UserRead` security | ⬜ | returns the bcrypt password hash |

### Login UI contract

- `GET /crypto/public-key` returns a PEM (`text/plain`)
- Import with Web Crypto: `importKey("spki", der, { name: "RSA-OAEP", hash: "SHA-256" }, false, ["encrypt"])`
- Encrypt `JSON.stringify({ email, password })`, base64 the ciphertext
- `POST /auth/login` with `{ "blob": "<base64>" }`
- Registration is `POST /users` (not `/auth/register`) with `{ username, email, password }`
- `GET /auth/me` for the session; `POST /auth/logout` for logout

### Cookie notes

- The `Session` cookie is `HttpOnly`, so `document.cookie = ...` **cannot** create it.
  Use DevTools → Application → Cookies, or the login UI.
- Minted cookies work because `SESSION_SECRET` comes from `backend/.env`; the RSA
  key is regenerated on every backend start but is only used by the login flow.
- On Codespaces the frontend origin is `https://<name>-5173.app.github.dev`.
  `socket_manager.py` must allow it (use `cors_allowed_origins="*"` for dev).

---

## Test scripts (current state)

`mint_cookies.py` does not run. Recommended replacement: create/lookup the users
directly with `hash_pass`, write `make_token(user.id)` to `alice_cookie.txt` /
`bob_cookie.txt`, and create the conversation with `ConversationService.create`.

`user_a.py` / `user_b.py`:

- connect with `headers={"Cookie": f"Session={session_cookie}"}`
- use `@client.on("message:new")`, not `@client.event def message_new(...)`
- read the conversation id from `conversation_id.txt` (written by the mint script)
- the backend now sends `sender_username` in the payload

Run all three with the backend environment:

```bash
cd backend && uv run python ../mint_cookies.py
cd backend && uv run python ../user_a.py
cd backend && uv run python ../user_b.py
```

---

## Verification checklist (A–D from the original handoff)

These only become testable after the frontend fixes:

1. **A — socket connects:** uvicorn logs `[Socket] User N connected (sid: ...)`
2. **B — join:** outbound frame `42["conversation:join",{"conversation_id":N}]`
3. **C — live messages:** `message:new` updates both users
4. **D — leave/reconnect:** switching emits `conversation:leave`, reconnect re-joins

For the current backend, a valid cookie is required; the login UI or DevTools
cookie injection replaces the broken `mint_cookies.py`.
