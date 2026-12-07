# ft_transcendence — Security & Code Review

**Scope:** Whole repository (backend FastAPI + PostgreSQL/Alembic, React 19 + Tailwind v4 frontend, nginx + Docker Compose) against the focus list provided and `en.subject.pdf`.
**Mode:** Report only. No files were modified or created except this one.
**How to read this:** The summary table below is sorted by severity. Each finding has a detailed entry with the exact `file:line`, the problem, why it matters, and a copy-paste fix. Because multi-line code inside a Markdown table is unreadable, the table carries a one-line fix pointer and the full snippet lives in the matching detail section.

---

## Severity summary

| ID | Severity | Location | Problem | Why it matters | Fix (see detail) |
|----|----------|----------|---------|----------------|------------------|
| C1 | Critical | `.env.example:10-19` | Real secrets committed: JWT `SESSION_SECRET`, Cloudflare API token, Google OAuth client secret, Gmail app password | Anyone with repo access can forge JWTs, impersonate OAuth users, send mail as you, burn your Cloudflare quota | Replace with placeholders + rotate all values |
| C2 | Critical | `nginx/ssl/we.key`, `nginx/ssl/rootCA-key.pem` | TLS server key and CA private key committed to git | Full MITM / traffic decryption; the CA key can sign any cert | `git rm --cached`, keep in `.gitignore`, regenerate |
| C3 | Critical | `frontend/src/App.tsx:115-116` | Privacy Policy and Terms of Service routes commented out | Subject says missing/inadequate legal pages = project rejection | Implement the two pages + footer links |
| C4 | Critical | `README.md:308-310` | Only 4 of the mandatory 14 module points are claimable | Subject requires 14 points to pass | Finish/demonstrate modules |
| C5 | High | `docker_compose.yml:27`, `backend/app/scripts/seed_all.py:505` | Startup seeds demo users with default password `password123` | Every deployment ships known-credential accounts | Gate seeding behind a flag, force a non-default password |
| H1 | High | `backend/app/modules/chat/socket_handlers.py:161-196` | `typing:*` and `message:read` do not check conversation membership | Any logged-in user can inject typing/read events into arbitrary conversation rooms | Add `is_participant` guard |
| H2 | High | `backend/app/modules/auth/router.py:187-208` | Account deletion requires no password / re-auth (check commented out) | A stolen access token can irreversibly delete the account | Require password (or TOTP) |
| H3 | High | `docker_compose.yml:27,38` | `uvicorn --reload` (dev/debug) kept on; `network_mode: host` exposes backend 8000 and Postgres 5432 directly | Debug server in "production"; browser can reach backend over plain HTTP (subject requires HTTPS) | Remove `--reload`, drop host networking, publish only nginx |
| H4 | High | `docker_compose.yml:27`, `backend/app/main.py:19` | Rate limiter keys on client IP but proxy headers are not honoured | All requests look like 127.0.0.1 → global 5/min across all users (DoS) and per-attacker limits are ineffective | Run uvicorn with `--proxy-headers --forwarded-allow-ips` |
| H5 | High | `.env.example:20-21` | `GOOGLE_REDIRECT_URI=http://localhost:8000/...` | OAuth callback sent over plain HTTP, bypassing nginx HTTPS | Point at `https://localhost:8443/auth/google/callback` |
| M1 | Medium | `backend/app/modules/chat/service.py:33`, `chat/router.py:29-45` | N+1 on the inbox: per-conversation lazy loads for participants, last message, unread count | Inbox latency grows with conversation count | Eager-load / aggregate |
| M2 | Medium | `backend/app/modules/friends/service.py:198-203` | N+1: `_accepted_friend_ids` + `db.get(User)` per friend row | Friend/request lists scale poorly | Batch the lookups |
| M3 | Medium | `backend/app/modules/chat/schemas.py:4-5`, `chat/service.py:73` | Chat message content has no length/type validation | Unbounded `Text` writes → DB bloat / DoS | Add `Field(max_length=...)` |
| M4 | Medium | `backend/app/modules/auth/totp.py:18` | TOTP secret encryption key derived from the JWT signing key | One key compromise breaks both auth and 2FA secrets | Require a dedicated `TOTP_ENCRYPTION_KEY` |
| M5 | Medium | `backend/app/migration/env.py:10,19` | No `include_object` filter; functional GIN indexes are `text()` based | Autogenerate will keep trying to drop the pg_trgm/fts indexes (it already did once — see `85d4a88858e6`) | Add `include_object` to protect them |
| M6 | Medium | `backend/app/modules/chat/router.py:73` | `limit`/`offset` on message history unvalidated | Negative/oversized values cause 500s or heavy scans | Use `Query(..., ge=..., le=...)` |
| M7 | Medium | `backend/app/modules/chat/socket_handlers.py:32-35` | `?token=` fallback puts the JWT in the URL | Tokens leak into proxy/access logs | Drop the query fallback |
| M8 | Medium | `backend/app/modules/posts/router.py:100-103` | On `IntegrityError` the like is rolled back but `liked=True` is still returned | Client state desyncs on the double-like race | Set `liked=False` in the except branch |
| L1 | Low | `backend/app/modules/auth/router.py:277` and `:480` | `oauth_fail` defined twice; the first is dead code | Confusing; error redirect target silently differs from the first definition | Delete the duplicate |
| L2 | Low | `backend/app/modules/auth/router.py:102-104` | Register returns 409 for taken username/email | Account enumeration | Generic message / always-201 |
| L3 | Low | `frontend/src/api/socket.ts:21-24` and 16 other sites | `console.log`/`console.error` in the app | Subject: "no warnings or errors about the Javascript code" in console | Remove or gate debug logs |
| L4 | Low | `nginx/conf/default.conf:34-39` | API location missing `X-Forwarded-Proto`/`Host`; `/search` not proxied | Backend sees http; search only works via the Vite dev proxy | Add headers + `/search` |

---

## Critical

### C1 — Real secrets committed in `.env.example`

**File:** `.env.example` (lines 10-19)

```
10: SESSION_SECRET=***REMOVED***
11: CLOUDFLARE_API_TOKEN=***REMOVED***
12: CLOUDFLARE_ACCOUNT_ID=***REMOVED***
15: EMAIL_USER = alirami009@gmail.com
16: EMAIL_PASSWORD = "***REMOVED***"
18: GOOGLE_CLIENT_ID=161013235207-...
19: GOOGLE_CLIENT_SECRET=***REMOVED***
```

**Problem.** `.env.example` is meant to be a template, but it contains live credentials. `l_env.py:31` loads `SESSION_SECRET` as `SECRET_KEY` and `tokens.py:16` signs every access/refresh/2FA token with it — anyone who can read this file can mint a valid admin token. `l_env.py:35` also derives the TOTP Fernet key from the same value (`totp.py:18`), so the leaked secret also decrypts stored 2FA secrets. The Google client secret, Cloudflare token and Gmail app password are all directly abusable.

**Why it matters.** This is a full authentication bypass and a credential-exfiltration kit in one file, and it is in git history (commits `6063f5e2`, `c21cb5eb` touched it). Rotating the values is required even after the file is cleaned, because history retains them.

**Fix.**

```dotenv
# .env.example  — placeholders only, no real values
POSTGRES_USER=TEST
POSTGRES_PASSWORD=change-me
POSTGRES_DB=testdb

DB=postgresql+psycopg://${POSTGRES_USER}:${POSTGRES_PASSWORD}@localhost:5432/${POSTGRES_DB}

# Generate with: python -c "import secrets; print(secrets.token_urlsafe(64))"
SESSION_SECRET=replace-me
# Rotate every value below in the provider console, then paste the NEW values
CLOUDFLARE_API_TOKEN=replace-me
CLOUDFLARE_ACCOUNT_ID=replace-me
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=replace-me
EMAIL_PASSWORD=replace-me
GOOGLE_CLIENT_ID=replace-me
GOOGLE_CLIENT_SECRET=replace-me
GOOGLE_REDIRECT_URI=https://localhost:8443/auth/google/callback
FRONTEND_URL=https://localhost:8443
COOKIE_SECURE=true
# Dedicated key so 2FA does not depend on the JWT signing key
TOTP_ENCRYPTION_KEY=replace-with-fernet-key
```

Then rotate: Google OAuth client secret (Google Cloud Console), Cloudflare API token, the Gmail app password, and generate a new `SESSION_SECRET`. Purge the values from git history (`git filter-repo` or BFG) before the repo is ever shared.

---

### C2 — TLS and CA private keys committed

**Files:** `nginx/ssl/we.key`, `nginx/ssl/rootCA-key.pem` (tracked: `git ls-files` lists both), plus `nginx/ssl/we.crt`, `nginx/ssl/rootCA.pem`.

**Problem.** The server private key and the root CA private key are in the repository. `.gitignore` lists `nginx/ssl/` but the files were already tracked, so the ignore rule does nothing.

**Why it matters.** Whoever has the server key can decrypt/inject traffic for `localhost:8443` (and any cert issued by that CA), and the CA key can be used to sign trusted certificates — a complete MITM position. The nginx image actually regenerates certs at runtime (`nginx/conf/ssl.sh`), so the committed files are not even needed.

**Fix.**

```bash
# Remove from the index but keep locally if you still want them
git rm --cached nginx/ssl/we.key nginx/ssl/rootCA-key.pem nginx/ssl/we.crt nginx/ssl/rootCA.pem
# .gitignore already contains: nginx/ssl/  — verify it stays
```

The runtime entrypoint already regenerates them, so nothing else is needed:

```bash
# nginx/conf/ssl.sh (already correct — regenerates if missing)
if [ ! -f "$SSL_DIR/we.crt" ] || [ ! -f "$SSL_DIR/we.key" ]; then
    mkcert -cert-file "$SSL_DIR/we.crt" -key-file "$SSL_DIR/we.key" "${DOMAIN_NAME:-localhost}" localhost 127.0.0.1 ::1
fi
```

Treat the exposed CA as burned: invalidate/regenerate.

---

### C3 — Privacy Policy and Terms of Service pages are missing

**File:** `frontend/src/App.tsx:12-13, 115-116`

```tsx
12: // import Privacy from './pages/Privacy'
13: // import Terms from './pages/Terms'
...
115:      {/* <Route path="/privacy" element={<Privacy />} /> */}
116:      {/* <Route path="/terms" element={<Terms />} /> */}
```

**Problem.** The subject states these pages are mandatory, must be reachable (e.g. footer links), and must not be placeholders — "Missing or inadequate Privacy Policy/Terms of Service pages will result in project rejection." They are commented out and the page components are not present.

**Why it matters.** This is a pass/fail requirement independent of the security issues.

**Fix.** Create two real pages and wire them up (and add footer links):

```tsx
// frontend/src/pages/Privacy.tsx
export default function Privacy() {
  return (
    <main className="prose prose-invert mx-auto max-w-3xl px-6 py-12">
      <h1>Privacy Policy</h1>
      <p>Last updated: {new Date().getFullYear()}</p>
      <h2>Data we collect</h2>
      <p>Account email, username, password hash, optional avatar and bio, posts,
      comments, messages and interview answers generated in the app.</p>
      <h2>How we use it</h2>
      <p>Only to operate the service: authenticate you, display your content,
      deliver notifications and evaluate interview answers via our AI provider.</p>
      <h2>Your rights</h2>
      <p>You can edit your profile, and delete your account from Settings, which
      removes your data.</p>
    </main>
  )
}
```

```tsx
// frontend/src/pages/Terms.tsx
export default function Terms() {
  return (
    <main className="prose prose-invert mx-auto max-w-3xl px-6 py-12">
      <h1>Terms of Service</h1>
      <p>By creating an account you agree to use this service lawfully and to
      treat other users with respect.</p>
      <h2>Content</h2>
      <p>You are responsible for the posts, comments and messages you publish.</p>
      <h2>Termination</h2>
      <p>We may suspend accounts that abuse the service. You may delete your
      account at any time.</p>
    </main>
  )
}
```

```tsx
// frontend/src/App.tsx
import Privacy from './pages/Privacy'
import Terms from './pages/Terms'
// inside <Routes>:
<Route path="/privacy" element={<Privacy />} />
<Route path="/terms"   element={<Terms   />} />
```

---

### C4 — Only 4 of the mandatory 14 module points are met

**File:** `README.md:308-310`

> **Current point calculation:** 4 points are fully implemented and claimable (framework 2 + ORM 1 + OAuth 1). The remaining modules are in progress and score 0 until they are complete and demonstrable.

**Problem.** The subject requires 14 points; the project self-reports 4. This is not a code fix, but it is the single biggest reason the project would not validate. It should be tracked as a first-class blocker.

**Why it matters.** "Non-functional or incomplete modules = 0 points." Even fully-working code that isn't demonstrable does not count.

**Fix.** Prioritise the shortest credible path (the README already lists one): finish the Socket.IO chat client (WebSockets Major, 2), then friends + online status (users interact 2 + standard user management 2), notification UI (1), generalised file upload (1), custom design system (1), advanced chat (1). Verify each end-to-end before claiming it.

---

## High

### C5 / H5 — Startup seeds known-credential accounts; OAuth callback over HTTP

**File:** `docker_compose.yml:27`, `backend/app/scripts/seed_all.py:505`, `.env.example:20-21`

```
# docker_compose.yml:27
command: sh -c "alembic upgrade head && python scripts/seed_all.py && uvicorn main:socket_app --host 0.0.0.0 --port 8000 --reload"

# seed_all.py:505
password = os.getenv("SEED_PASSWORD", "password123")

# .env.example:20-21
GOOGLE_REDIRECT_URI=http://localhost:8000/auth/google/callback
FRONTEND_URL=http://localhost:5173
```

**Problem.** Seeding runs on every container start and creates users (`alice@test.com`, `bob@test.com`, …) with the password `password123` unless `SEED_PASSWORD` is overridden. Separately, the example OAuth redirect and frontend URL are `http://` and point straight at the backend port, bypassing nginx HTTPS — the subject requires browser→backend traffic to use HTTPS.

**Why it matters.** Any evaluation deployment exposes working accounts with a published password, and the OAuth flow (and therefore the auth code) travels in clear text.

**Fix.**

```python
# backend/app/scripts/seed_all.py  (main())
def main() -> int:
    if os.getenv("SEED_DEMO_DATA", "false").lower() not in ("1", "true", "yes"):
        print("Seeding skipped (set SEED_DEMO_DATA=true to enable).")
        return 0
    password = os.getenv("SEED_PASSWORD")
    if not password:
        raise SystemExit("SEED_PASSWORD must be set when seeding demo data")
    ...
```

```yaml
# docker_compose.yml
command: sh -c "alembic upgrade head && ( [ \"$SEED_DEMO_DATA\" = \"true\" ] && python scripts/seed_all.py || true ) && uvicorn main:socket_app --host 0.0.0.0 --port 8000"
```

```dotenv
# .env.example
GOOGLE_REDIRECT_URI=https://localhost:8443/auth/google/callback
FRONTEND_URL=https://localhost:8443
```

---

### H1 — Socket.IO typing/read events skip the participant check

**File:** `backend/app/modules/chat/socket_handlers.py:161-196`

```python
161: @sio.on("typing:start")
162: async def typing_start(sid: str, data: dict):
163:     user_id = sid_to_user_id.get(sid)
164:     conversation_id = data.get("conversation_id")
165:     if user_id and conversation_id:
...
188: @sio.on("message:read")
189: async def message_read(sid: str, data: dict):
...
193:        room = f"conversation_{conversation_id}"
194:        await sio.emit("unread:update", {...}, room=room, skip_sid=sid)
```

**Problem.** `conversation:join` (line 91) and `message:send` (line 133) call `ConversationService.is_participant`, but `typing:start`, `typing:stop` and `message:read` do not. A Socket.IO server can emit into any room name, so an authenticated user can call `message:read`/`typing:start` with an arbitrary `conversation_id` and broadcast spoofed "user X read this" / "user X is typing" events into a conversation they are not part of.

**Why it matters.** Realistic scenario: any logged-in account can spam or spoof presence/read state for other users' private conversations. It does not leak message contents (the attacker cannot join the room), so it is a spoof/spam issue rather than a data breach.

**Fix.** Add the same guard to each event:

```python
# backend/app/modules/chat/socket_handlers.py
@sio.on("typing:start")
async def typing_start(sid: str, data: dict):
    user_id = sid_to_user_id.get(sid)
    conversation_id = data.get("conversation_id") if data else None
    if not user_id or not conversation_id:
        return
    db = session()
    try:
        status = db.scalar(select(User.interview_status).where(User.id == user_id))
        if status is None or status == InterviewStatus.FAILED.value:
            return
        if not ConversationService.is_participant(db, conversation_id, user_id):
            return
    finally:
        db.close()
    room = f"conversation_{conversation_id}"
    await sio.emit("typing", {"conversation_id": conversation_id, "user_id": user_id, "is_typing": True},
                   room=room, skip_sid=sid)
```

Apply the identical `is_participant` check inside `typing_stop` and `message_read` before emitting.

---

### H2 — Account deletion requires no password or re-authentication

**File:** `backend/app/modules/auth/router.py:187-208`

```python
187: @router.post("/delete", status_code=200)
188: def delete(data: deletes, response: Response, current_user: user = Depends(get_current_user), ...):
190:     # if not check_pass(data.password, current_user.password):
191:     #     raise HTTPException(status_code=401, detail="Current password is incorrect")
192:     if data.confirm != "Delete Account":
193:         raise HTTPException(status_code=400, detail='Type "Delete Account" and confirm')
```

**Problem.** The password verification is commented out; only the literal confirmation string is required. A valid access token is enough to delete the account.

**Why it matters.** Access tokens live in memory and are short-lived (10 min), which limits the window, but any token theft (XSS-adjacent, shared machine, logged-in browser) becomes a destructive, irreversible account deletion instead of a read. For Google-only accounts a password cannot be required, so accept a TOTP code or a fresh OAuth confirmation instead.

**Fix.**

```python
# backend/app/modules/auth/router.py — re-enable the guard
from modules.auth.totp import decrypt_totp_secret, verify_totp_code

@router.post("/delete", status_code=200)
def delete(data: deletes, response: Response,
           current_user: user = Depends(get_current_user), db: Session = Depends(get_db)):
    if data.confirm != "Delete Account":
        raise HTTPException(status_code=400, detail='Type "Delete Account" and confirm')

    if current_user.google_id is None:
        if not data.password or not check_pass(data.password, current_user.password):
            raise HTTPException(status_code=401, detail="Current password is incorrect")
    else:
        secret = decrypt_totp_secret(current_user.totp_secret) if current_user.totp_secret else None
        if not secret or not data.code or not verify_totp_code(secret, data.code):
            raise HTTPException(status_code=401, detail="Two-factor code required to delete this account")
    ...
```

Re-introduce `password` / `code` on the `deletes` schema (`backend/app/modules/auth/schemas.py:86`).

---

### H3 — Dev server and debug settings left on, containers on host network

**File:** `docker_compose.yml:27,38,50,63`, `frontend/Dockerfile` (CMD `npm run dev`)

```
27: command: sh -c "alembic upgrade head && python scripts/seed_all.py && uvicorn main:socket_app --host 0.0.0.0 --port 8000 --reload"
38:   network_mode: host
50:   network_mode: host
63:   network_mode: host
```

**Problem.** The backend runs `uvicorn ... --reload` (the auto-reload dev server) and the frontend runs the Vite dev server. Every service uses `network_mode: host`, so PostgreSQL (5432) and the FastAPI backend (8000) are reachable directly from the host — a browser can talk to the API over plain `http://` and bypass nginx, which contradicts the subject's HTTPS requirement. `--reload` should never run in a deployed container.

**Why it matters.** Debug/dev servers are not hardened and leak stack traces; host networking removes the container network boundary and the ability to expose only port 8443.

**Fix.**

```yaml
# docker_compose.yml
services:
  postgresql:
    # no network_mode
    expose: ["5432"]        # internal only
  backend:
    command: sh -c "alembic upgrade head && uvicorn main:socket_app --host 0.0.0.0 --port 8000 --proxy-headers --forwarded-allow-ips='*'"
    ports: ["8000:8000"]    # or drop entirely and let nginx proxy
  nginx:
    ports: ["8443:8443", "8080:8080"]
```

For the frontend, build static assets and serve them (e.g. `npm run build` + nginx static root, or `vite preview`) rather than `npm run dev`.

---

### H4 — Rate limiting is effectively global because proxy headers are ignored

**File:** `docker_compose.yml:27`, `backend/app/main.py:19`, `nginx/conf/default.conf:34-38`

```python
# main.py
19: limiter = Limiter(key_func=get_remote_address)
```

```
# nginx/conf/default.conf
36: proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
37: proxy_set_header X-Real-IP $remote_addr;
```

**Problem.** `slowapi`'s `get_remote_address` reads `request.client.host`. uvicorn is started without `--proxy-headers`, so it does not trust/propagate `X-Forwarded-For`; behind nginx (and with host networking) every request arrives from `127.0.0.1`. All users therefore share one rate-limit bucket.

**Why it matters.** The 5/minute limit on `/auth/login`, `/auth/register`, `/auth/send-password`, `/auth/verify`, `/auth/2fa/*` becomes a global 5/minute for the entire site: after five legitimate logins per minute, every other user is locked out (a trivial denial of service), while a distributed attacker is not meaningfully slowed.

**Fix.**

```yaml
# docker_compose.yml:27
command: sh -c "alembic upgrade head && uvicorn main:socket_app --host 0.0.0.0 --port 8000 --proxy-headers --forwarded-allow-ips='*'"
```

With `--proxy-headers`, Starlette populates `request.client.host` from `X-Forwarded-For` (only trust this because nginx is the sole ingress; do not use `'*'` if the backend port is exposed directly). Verify by logging `get_remote_address(request)` in a test.

---

## Medium

### M1 — N+1 queries when listing conversations

**File:** `backend/app/modules/chat/service.py:33`, `backend/app/modules/chat/router.py:29-45`, `backend/app/modules/chat/models.py:18-20`

```python
# service.py
33: return db.scalars(select(Conversation).join(ConversationParticipant)
      .where(ConversationParticipant.user_id == user_id)
      .order_by(Conversation.updated_at.desc())).all()
```

```python
# router.py:32-45
for conversation in conversations:
    participants=[... for participant in conversation.participants]   # lazy load per conversation
    last_message=conversation.last_message                            # loads .messages per conversation
    unread_count=MessageService.unread_count(db, conversation.id, current_user.id)  # 1 query per conversation
```

**Problem.** For N conversations this issues roughly 3N+ queries: participants, each participant's user (via `ConversationParticipant.username`), the whole `messages` list (just to read the last one), and one `unread_count` aggregate each.

**Why it matters.** The inbox is the first screen a user opens; on a busy account it scales linearly with conversation count and multiplies DB round-trips.

**Fix.** Eager-load relationships and aggregate unread counts in one grouped query:

```python
# backend/app/modules/chat/service.py
from sqlalchemy.orm import selectinload

@staticmethod
def get_all(db, user_id):
    return db.scalars(
        select(Conversation)
        .join(ConversationParticipant)
        .where(ConversationParticipant.user_id == user_id)
        .options(
            selectinload(Conversation.participants).joinedload(ConversationParticipant.user),
            selectinload(Conversation.messages),
        )
        .order_by(Conversation.updated_at.desc())
        .limit(50)
    ).all()

@staticmethod
def unread_counts(db, conversation_ids, user_id) -> dict[int, int]:
    rows = db.execute(
        select(Message.conversation_id, func.count(Message.id))
        .where(
            Message.conversation_id.in_(conversation_ids),
            Message.sender_id != user_id,
            Message.is_read.is_(False),
        )
        .group_by(Message.conversation_id)
    ).all()
    return {cid: n for cid, n in rows}
```

Then use `unread_counts(...)` once and `selectinload(Conversation.messages)` so `last_message` does not trigger a load.

---

### M2 — N+1 queries in the friends listings

**File:** `backend/app/modules/friends/service.py:198-203`

```python
198: person = db.get(User, other_user_id)
199: if person is None: ...
201: if caller_friend_ids is None:
202:     caller_friend_ids = _accepted_friend_ids(db, current_user_id)
203: other_friend_ids = _accepted_friend_ids(db, other_user_id)
```

**Problem.** `_to_list_item` runs a `db.get(User, ...)` and an `_accepted_friend_ids` query for every row. `list_incoming`/`list_outgoing`/`list_friends` loop over all rows, so each produces 2N+2 queries.

**Why it matters.** Same class of scaling problem as M1 on the connections page.

**Fix.** Batch both lookups once for the whole page and pass the maps in:

```python
# backend/app/modules/friends/service.py
def _friend_id_map(db, user_ids: set[int]) -> dict[int, set[int]]:
    rows = db.scalars(
        select(Friendships).where(
            Friendships.status == "accepted",
            or_(Friendships.requester_id.in_(user_ids), Friendships.receiver_id.in_(user_ids)),
        )
    ).all()
    out: dict[int, set[int]] = {uid: set() for uid in user_ids}
    for row in rows:
        if row.requester_id in out: out[row.requester_id].add(row.receiver_id)
        if row.receiver_id in out: out[row.receiver_id].add(row.requester_id)
    return out

def list_friends(db, current_user_id):
    friendships = db.scalars(select(Friendships).where(...)).all()
    other_ids = {f.receiver_id if f.requester_id == current_user_id else f.requester_id for f in friendships}
    people = {u.id: u for u in db.scalars(select(User).where(User.id.in_(other_ids | {current_user_id}))).all()}
    fmap = _friend_id_map(db, other_ids | {current_user_id})
    return [_to_list_item_fast(f, current_user_id, people, fmap) for f in friendships]
```

---

### M3 — Chat messages have no content length validation

**File:** `backend/app/modules/chat/schemas.py:4-5`, `backend/app/modules/chat/service.py:73-83`

```python
# schemas.py
4: class MessageCreate(BaseModel):
5:     content: str
```

**Problem.** The socket handler (`socket_handlers.py:114-135`) accepts `data["content"]` straight from the client and stores it in a `Text` column with no bound. The `MessageCreate` schema is also unconstrained (and appears unused by the socket path). Posts/comments are capped (5000/2000 chars); messages are not.

**Why it matters.** A single client can write multi-megabyte messages, bloating storage and every subsequent history response; this is a cheap DoS and violates the "all inputs validated" requirement.

**Fix.**

```python
# backend/app/modules/chat/schemas.py
from pydantic import BaseModel, Field, field_validator

class MessageCreate(BaseModel):
    content: str = Field(min_length=1, max_length=4000)

    @field_validator("content")
    @classmethod
    def _strip(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("Message cannot be empty")
        return v
```

```python
# backend/app/modules/chat/socket_handlers.py — enforce server-side on the socket path
content = data.get("content")
if not isinstance(content, str) or not content.strip():
    return
content = content.strip()
if len(content) > 4000:
    await sio.emit("message:error", {"detail": "Message is too long (max 4000 characters)."}, to=sid)
    return
```

---

### M4 — TOTP secrets encrypted with a key derived from the JWT secret

**File:** `backend/app/modules/auth/totp.py:14-19`

```python
14: def _get_fernet() -> Fernet:
15:     explicit_key = os.getenv("TOTP_ENCRYPTION_KEY")
16:     if explicit_key:
17:         return Fernet(explicit_key.encode())
18:     digest = hashlib.sha256(f"verity-totp:{SECRET_KEY}".encode()).digest()
19:     return Fernet(base64.urlsafe_b64encode(digest))
```

**Problem.** When `TOTP_ENCRYPTION_KEY` is unset (the default, and what `.env.example` implies), the TOTP encryption key is `SHA256("verity-totp:" + SESSION_SECRET)`. That couples 2FA secret confidentiality to the JWT signing key — and the JWT signing key is a static value, not rotated on compromise. It also means the leaked `SESSION_SECRET` from C1 decrypts every stored `totp_secret`.

**Why it matters.** Rotating the JWT secret to respond to a leak would immediately make existing TOTP enrolments undecryptable; conversely, a leaked JWT secret reveals 2FA seeds, defeating the second factor.

**Fix.** Require a dedicated key and fail closed if it is absent:

```python
# backend/app/modules/auth/totp.py
def _get_fernet() -> Fernet:
    explicit_key = os.getenv("TOTP_ENCRYPTION_KEY")
    if not explicit_key:
        raise RuntimeError("TOTP_ENCRYPTION_KEY must be set (generate with: python -c \"from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())\")")
    return Fernet(explicit_key.encode())
```

Add `TOTP_ENCRYPTION_KEY=...` to `.env` and `.env.example`.

---

### M5 — Alembic autogenerate can drop the functional GIN search indexes

**File:** `backend/app/migration/env.py:10,19`, `backend/app/migration/versions/85d4a88858e6_add_comment_parent_id.py`

**Problem.** The FTS/trigram indexes are declared with `text()` in `posts/model.py:10-20` and `Index(..., postgresql_using="gin")` on `USERS`. `env.py` configures Alembic with no `include_object`/`compare_type` filters, so reflection does not round-trip these expression indexes and `alembic revision --autogenerate` emits `op.drop_index(...)` for them. This already happened: `20261205_add_comment_likes` contains a comment that `85d4a88858e6` "dropped the search indexes" and re-creates them defensively.

Note on the graph itself: the migration tree is **currently valid and single-headed** (`48fd8fdfa40c` is the only leaf; the `20261204_merge_heads` / `20261205_merge_heads` / `48fd8fdfa40c` merge migrations resolve the branches), so "multiple heads" is *not* an active failure — it is a recurring auto-generation hazard.

**Why it matters.** A future autogenerated migration silently removes the performance indexes that make search usable, degrading to sequential scans on `POSTS.content`.

**Fix.** Protect the expression indexes from autogenerate:

```python
# backend/app/migration/env.py
IGNORED_INDEXES = {"ix_posts_content_fts", "ix_posts_content_trgm",
                   "ix_users_username_trgm", "ix_users_expertise_trgm"}

def _include_object(obj, name, type_, reflected, compare_to):
    if type_ == "index" and name in IGNORED_INDEXES:
        return False
    return True

def run_migrations_online():
    with engine.connect() as connection:
        context.configure(
            connection=connection,
            target_metadata=target_metadata,
            include_object=_include_object,
        )
        with context.begin_transaction():
            context.run_migrations()
```

Also consider giving the FK/check constraints explicit names (the autogenerated `90-91` in `85d4a88858e6` and `e01056ee0249` use `None`, which makes `downgrade()` fail as the files' own warning comments note).

---

### M6 — Unvalidated pagination on message history

**File:** `backend/app/modules/chat/router.py:72-78`

```python
72: @router.get("/conversations/{conversation_id}/messages", response_model=list[MessageResponse])
73: async def get_conversation_messages(conversation_id: int, limit: int = 50, offset: int = 0, ...):
```

**Problem.** `limit`/`offset` accept any integer. `limit=-1` or a huge `offset` will raise at the DB layer or force expensive scans.

**Fix.**

```python
from fastapi import Query
async def get_conversation_messages(
    conversation_id: int,
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
    ...
):
```

---

### M7 — JWT accepted from the query string

**File:** `backend/app/modules/chat/socket_handlers.py:31-35`

```python
31: if not token:
32:     qs = environ.get("QUERY_STRING", "")
33:     for part in qs.split("&"):
34:         if part.startswith("token"):
35:             token = part.split("=", 1)[1]
```

**Problem.** The access token is accepted via `?token=`. The frontend already supplies it through the Socket.IO `auth` payload (`frontend/src/api/socket.ts:17-18`), so the fallback is unnecessary.

**Why it matters.** URLs are logged by nginx, proxies and browsers; a token in a query string leaks into places a header would not.

**Fix.** Remove the query fallback and require `auth["token"]`:

```python
@sio.on("connect")
async def connect(sid, environ, auth: dict | None = None):
    token = auth.get("token") if isinstance(auth, dict) else None
    if not token:
        return False
    ...
```

(`startswith("token")` also matches query params like `token=`, the earlier concern about mismatched names is moot once removed.)

---

### M8 — Race on liking a post reports the wrong state

**File:** `backend/app/modules/posts/router.py:96-111`

```python
 97: if like is None:
 98:     db.add(PostLike(post_id=post_id, user_id=current_user.id))
 99:     liked = True
100:     try:
101:         db.commit()
102:     except IntegrityError:
103:         db.rollback()
...
111: return {"liked": liked, "like_count": count}
```

**Problem.** When two requests toggle the same like concurrently, the loser hits the unique constraint, rolls back — but `liked` remains `True`, so the response disagrees with the database.

**Why it matters.** Cosmetic client desync in a narrow race; low impact but the returned state is simply wrong.

**Fix.**

```python
    except IntegrityError:
        db.rollback()
        liked = False
```

---

## Low

### L1 — `oauth_fail` defined twice (first is dead code)

**File:** `backend/app/modules/auth/router.py:277-281` and `:480-484`

```python
277: def oauth_fail(reason: str) -> RedirectResponse:
278:     resp = RedirectResponse(f"{FRONTEND_URL}/login?error={reason}")
...
480: def oauth_fail(reason: str) -> RedirectResponse:
481:     resp = RedirectResponse(f"{FRONTEND_URL}/oauth-error?reason={reason}")
```

**Problem.** The second definition shadows the first at runtime, so every failure path redirects to `/oauth-error` (a real route with a matching component, so behaviour is fine) and the first function is never used. It is misleading dead code.

**Fix.** Delete the first definition (`router.py:277-281`). No behavioural change.

---

### L2 — Registration reveals whether a username/email exists

**File:** `backend/app/modules/auth/router.py:102-104`

```python
102: seeing = db.execute(select(user).where(or_(user.email == data.email, user.username == data.username))).scalars().first()
103: if seeing:
104:     raise HTTPException(status_code=409, detail="Username or email already taken")
```

**Problem.** A distinct 409/`"already taken"` response lets an attacker enumerate accounts. Login is already enumeration-safe (constant `DUMMY_HASH`), so registration is the weak link.

**Why it matters.** Enables targeted credential attacks and privacy leaks. Impact is low on its own (registration endpoints are commonly enumeration-friendly), but it is easy to improve.

**Fix.** Return a generic 201-shaped response, or hold the message constant:

```python
    if seeing:
        raise HTTPException(status_code=409, detail="Registration could not be completed")
```

---

### L3 — Console logging in the browser

**File:** `frontend/src/api/socket.ts:21-24` (and ~16 other `console.error` sites in `MessagesPage.tsx`, `NotificationSection.tsx`, `FriendsPage.tsx`, etc.)

```ts
21: socket.on('connect', () => console.log('Socket connectd'));
22: socket.on('disconnect', (reason) => console.log('Socket disconnected:', reason));
24: socket.on('connect_error', (err) => console.error('Socket error:', err.message));
```

**Problem.** The subject asks that no JS warnings/errors appear in the console. Logging on every connect/disconnect (and errors on transient network failures) fills the console, and React dev warnings are also possible.

**Fix.** Gate debug logging behind a dev flag and remove per-event logs:

```ts
const DEBUG = import.meta.env.DEV;
socket.on('connect', () => { if (DEBUG) console.debug('socket connected'); });
```

Also consider surfacing failures to the UI (a toast) instead of `console.error` in the catch handlers.

---

### L4 — nginx: missing forwarded headers and `/search` not proxied

**File:** `nginx/conf/default.conf:34-39`, `frontend/vite.config.ts`

```nginx
34: location ~ ^/(auth|posts|friends|chat|interview/sessions|docs|openapi.json|redoc|uploads) {
35:     limit_req zone=api_limit burst=20 nodelay;
36:     proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
37:     proxy_set_header X-Real-IP $remote_addr;
38:     proxy_pass http://localhost:8000;
39: }
```

**Problem.** (1) The backend regex location does not set `X-Forwarded-Proto`/`Host`, so once proxy headers are trusted (H4) the scheme may be read as http. (2) `/search` is missing from the proxy list; the frontend calls `/api/search...` (`searchApi.ts`), which falls through `location /` to Vite's dev proxy — so search breaks in any setup without the Vite proxy (and adds an extra hop).

**Fix.**

```nginx
    location ~ ^/(auth|posts|friends|chat|interview|search|notifications|docs|openapi.json|redoc|uploads) {
        limit_req zone=api_limit burst=20 nodelay;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_pass http://localhost:8000;
    }
```

---

## Checks that came back clean (explicitly reviewed)

These were in the focus list; after reading the code they are **not** problems, so you can skip them:

- **Tokens in `localStorage`** — not present. The access token lives in a module variable (`frontend/src/api/api.ts:4,67-77`) and the refresh token is an `HttpOnly` cookie (`router.py:78`). The only `localStorage` use is the language preference (`i18n.tsx:1177`). This is the safer pattern.
- **XSS via markdown / `dangerouslySetInnerHTML`** — none. `grep` for `dangerouslySetInnerHTML`/`innerHTML` finds nothing. `renderInlineMarkdown.tsx` returns React elements (auto-escaped) and its link regex only matches `https?://`, so `javascript:` URLs cannot pass.
- **SQL injection in `search/service.py`** — not present. All predicates are SQLAlchemy Core constructs (`func.to_tsvector`, `func.websearch_to_tsquery`, `.ilike(..., escape="\\")`, `func.similarity`) with bound parameters; `escape_like` escapes `%`/`_`/`\`. There is no raw string interpolation. (Note `func.similarity` correctly depends on the `pg_trgm` extension created in `20261203_add_search_indexes`.)
- **Object-level authorisation** — posts (`router.py:56,72`), comments (`172,189`), likes, friends (`_respond_to_request`/`cancel_request`/`remove_friend` all verify the caller), interviews (`service.get_session`/`submit_answer` filter by `user_id`), and chat read endpoints (`is_participant` on `get_conversation` and `get_conversation_messages`) all enforce ownership/participation. The only authorisation gap found is the socket events in H1.
- **Cookie flags** — `refresh`, `oauth_state` and `oauth_verifier` are all `HttpOnly`, `Secure` (configurable, default true) and `SameSite=Lax` (`router.py:78,309-310`). Reasonable.
- **Alembic multiple heads** — not present; merge migrations resolve the branches to a single head (`48fd8fdfa40c`). The residual risk is autogenerate dropping indexes (M5), not competing heads.
- **Password hashing / login** — bcrypt with per-hash salt (`functions.py:28-35`), constant-time-ish dummy-hash comparison for unknown users (`router.py:58,66`), `tenant`-safe username uniqueness checks. Good.
- **2FA brute force** — `2fa/login` requires a valid `2fa_pending` JWT first and is limited to 5/min (`router.py:555`); a 6-digit code over a 5-minute token window is not brute-forceable. Fine.
- **JWT handling** — HS256 pinned, `require` claims enforced, token-version (`tv`) checked against the DB on every request (`session.py:23-37`, `tokens.py:30-36`), so `logout`/password-change/2FA-disable revoke sessions. Good.
- **Password reset** — code is 6 digits, stored hashed, expires in 10 minutes, `attempts` capped at 10, and enumeration-safe (`send-password` returns `True` for unknown emails). Acceptable.

---

## Top 5 fixes (do these first)

1. **Rotate and remove the leaked secrets (C1, C2).** Purge `.env.example`, remove the TLS/CA private keys from the index, and rotate every credential — the JWT secret alone is a full auth bypass.
2. **Add the missing legal pages (C3).** Privacy Policy + Terms of Service with real content and footer links; this is an immediate project-rejection item and is quick.
3. **Fix the rate-limiting proxy configuration (H4).** Without `--proxy-headers`, the 5/min auth limits become a global site-wide lockout and stop protecting anything. One-line change plus a verification log.
4. **Stop shipping the dev/debug setup (C5, H3).** Remove `--reload`, stop seeding `password123` accounts on boot, drop `network_mode: host`, and serve the API only through nginx over HTTPS.
5. **Close the 2FA/account-takeover and socket gaps (M4, H1, H2).** Give TOTP its own encryption key, add the participant checks to `typing:*`/`message:read`, and require a password (or TOTP code) before account deletion.

---

## Notes and limitations

- I did not execute the app, migrations or a database; findings are from source review. Where a claim depends on runtime behaviour (e.g. Starlette `{user_id:int}` path converters, whether React emits dev warnings) I did not flag it.
- The frontend type-check was **not** run: `node_modules` is absent and installing it would modify the working tree, which this review must not do. `tsconfig.app.json` enables `noUnusedLocals`/`noUnusedParameters` and the Docker frontend runs `npm run dev` (no type-check), so `npm run build` (`tsc -b`) is the only place TS errors would surface. A heuristic scan of imports did not find obvious unused imports, but this is not a substitute for `tsc`.
- `requirements.txt` is in fact pinned (the README's "not pinned" limitation is out of date).
- The `frontend/src/router.ts` hash router appears unused (the app uses `react-router-dom` via `App.tsx`/`main.tsx`); not a defect, just dead code.

---

## Engineering review (/plan-eng-review)

**Target:** the whole `ft_transcendence` tree as it stands on `main` (backend FastAPI + SQLAlchemy/Alembic + PostgreSQL, chat over Socket.IO, React 19 + Tailwind v4 frontend, nginx TLS, Docker Compose). **Report only** — nothing is edited, committed or pushed by this review; every suggestion below is a snippet you can paste yourself.

**Method:** source reading only (no app, DB or migration was executed). Where a finding overlaps the earlier security/code review it is cross-referenced by its id (`C*`/`H*`) and only the *engineering* angle is added; it is not re-litigated. The earlier review's "checks that came back clean" still hold.

Tone: this is a capable, readable student codebase whose architecture is fine at the module level but whose **engineering discipline breaks down at three seams**: cross-module coupling + duplicated code, the migration/test/deploy story, and the "one command" packaging the subject requires. The risks below are ordered by how likely they are to bite during evaluation or on a fresh clone.

---

### 1. Architecture — module split, coupling, shared & duplicated code

#### What's good

- **Clean per-feature module shape.** Each domain is a folder with `router.py` / `service.py` / `models.py` / `schemas.py` (`auth`, `chat`, `friends`, `interview`, `posts`, `search`, plus `notifications` living inside `chat`). `backend/app/main.py:23-28` composes the routers in six lines.
- **One shared persistence layer.** `backend/app/databases.py` owns the single `engine`, `session` factory, `Base` and `get_db()` generator — imported everywhere instead of ad-hoc engines. `backend/app/socket_manager.py` is the single Socket.IO server instance.
- **Auth is a genuine core with a good internal split:** `tokens.py` (JWT), `session.py` (dependency + revocation), `functions.py` (bcrypt/validation), `oauth.py` (PKCE), `totp.py` (2FA), `email.py` (SMTP). Reused by every module via `get_current_user` / `require_not_failed`.
- **Shared helpers are reused, not re-implemented:** `notify_user` (chat) is called from friends and posts; `serialize_user_interview_fields` (interview) is called from auth.

#### Risks

- **HIGH — `auth` ↔ `interview` import cycle.** `backend/app/modules/auth/router.py:22` imports `modules.interview.failure_service.serialize_user_interview_fields` and `:43` imports `modules.interview.models`, while `interview/router.py:3,5`, `interview/service.py:6`, and `interview/failure_service.py:6` all import from `modules.auth`. Login now transitively depends on the interview feature's models and AI-failure logic, so an interview-module refactor can break authentication, and the two modules cannot be tested independently.
- **HIGH — `notify_user` is a shared primitive trapped inside `chat`.** `friends/router.py:3` and `posts/router.py:11` reach into `modules.chat.service` just to create a notification. This is why the `posts` feed depends on `friends.service` (`posts/router.py:12`), which depends on `chat`. The dependency graph is a chain of feature modules instead of a thin shared layer:
  ```text
  posts ─┬─► chat.service (notify_user)
         └─► friends.service (list_friends) ─► auth
  friends ─► chat.service (notify_user)
  auth ◄─► interview            (cycle)
  search ─► posts.model, auth
  ```
- **MEDIUM — live duplicated frontend components/pages.** `frontend/src/components/post/PostCard.tsx` (72 lines; used by `FeedPage`, `ExplorePage`, `SearchPage`) and `frontend/src/components/posts/PostCard.tsx` (161 lines; used by `PublicProfilePage`) are two different implementations of the same UI, and the page directory carries whole duplicate pairs (`Login.tsx` vs `LoginPage.tsx`, `Resgister.tsx` vs `RegisterPage.tsx`, `Reset.tsx` vs `ResetPassPage.tsx`, `setting.tsx` vs `SettingsPage.tsx`). Only one of each is routed (`App.tsx`), so the rest is dead weight that will drift.
- **MEDIUM — naming/file inconsistency.** `posts` uses `model.py` (singular) while every other module uses `models.py`; `migration/env.ex.py` is a stray duplicate of `migration/env.py`; `frontend/src/router.ts` is an unused second router.
- **LOW — duplicate import in one file.** `backend/app/modules/friends/router.py:6` and `:9` both do `from modules.auth.models import user as User`. Harmless but a signal that files were merged without a cleanup pass.
- **LOW — no shared "core".** `read_token`/`is_participant`-style helpers, the `InterviewStatus` gate and the online-connection registry are spread across modules, so behavior that should be uniform (e.g. the interview gate) is re-implemented per call site — which is exactly how H1's missing socket guard happened.

#### Recommended changes

1. **Break the `auth` ↔ `interview` cycle** by moving the two things auth borrows into a neutral place. Cheapest fix: define the serialized profile fields where the `user` model lives, so `auth` never imports `interview`:

```python
# backend/app/modules/auth/models.py  (append, near the `user` model)
INTERVIEW_PROFILE_FIELDS = (
    "interview_status",
    "interview_fail_count",
    "interview_retry_after",
    "interview_current_cooldown_hours",
    "interview_next_cooldown_hours",
    "interview_last_score",
    "interview_last_feedback",
    "interview_last_reason",
)
```
```python
# backend/app/modules/auth/router.py:22  (replace the interview import)
# from modules.interview.failure_service import serialize_user_interview_fields
from modules.auth.models import INTERVIEW_PROFILE_FIELDS
```
Then let `interview` keep importing from `auth` (one-way dependency) and delete auth's `from modules.interview.models import InterviewSession` by querying through a small `interview.service` function if auth truly needs session counts. (Confirm what `auth/router.py` does with `InterviewSession` before deleting the import — grep shows it is imported at line 43.)

2. **Lift `notify_user` into its own module** so friends/posts stop importing chat internals:

```python
# backend/app/modules/notifications/service.py  (new, moved out of chat/service.py)
from modules.chat.models import Notification  # or move Notification here too

async def notify_user(db, user_id: int, content: str):
    ...
```
```python
# backend/app/modules/friends/router.py:3   and   posts/router.py:11
from modules.notifications.service import notify_user
# from modules.chat.service import notify_user
```

3. **Collapse the duplicate UI.** Pick `components/post/` as canonical, move the one extra screen that needs the richer card into it, then delete the losing copies:

```bash
# frontend/ — after repointing PublicProfilePage.tsx to components/post/PostCard
rm frontend/src/components/posts/PostCard.tsx
rm frontend/src/pages/LoginPage.tsx frontend/src/pages/RegisterPage.tsx \
   frontend/src/pages/ResetPassPage.tsx frontend/src/pages/SettingsPage.tsx
rm frontend/src/router.ts backend/app/migration/env.ex.py
```

4. **Rename for consistency** (optional, low value but cheap): `git mv backend/app/modules/posts/model.py backend/app/modules/posts/models.py` and update the four importers (`posts/router.py`, `search/service.py`, `migration/env.py`, `scripts/seed_all.py`, `tests/test_interview_failure.py`).

---

### 2. Data flow — request path and Socket.IO

#### What's good

- The HTTP edge is conventional: nginx terminates TLS, redirects `:8080 → :8443`, rate-limits API paths, and proxies to the right upstream.
- Auth is checked in one dependency (`get_current_user` in `auth/session.py`) rather than per-route, and JWT `tv` (token-version) is re-checked against the DB on every request, so logout/2FA-change/password-change revoke correctly.
- Socket auth reuses the same access token and rejects unauthenticated connects (`socket_handlers.py:26-49`).

#### HTTP request path

```text
Browser
  │  https://localhost:8443/...            http://localhost:8080 → 301 → :8443
  ▼
nginx  (:8443, TLS; conf/default.conf)
  ├─ location /                       → proxy_pass http://localhost:5173      (Vite/React)
  ├─ location /sockets                → proxy_pass http://localhost:8000      (Socket.IO + ws upgrade)
  └─ location ~ ^/(auth|posts|friends|chat|interview/sessions|docs|
                 openapi.json|redoc|uploads)
        limit_req 10r/s burst=20      → proxy_pass http://localhost:8000
                                                   │
                                                   ▼
                                        FastAPI (uvicorn, :8000; main.py)
                                          ├─ /auth      → auth.router
                                          ├─ /posts     → posts.router
                                          ├─ /chat      → chat.router
                                          ├─ /friends   → friends.router
                                          ├─ /interview → interview.router
                                          ├─ /search    → search.router
                                          ├─ /uploads   → StaticFiles(UPLOAD_DIR)
                                          └─ Depends(get_current_user)
                                                decode JWT (HS256) → SELECT USERS (tv check)
                                                   │
                                                   ▼
                                     SQLAlchemy Session (databases.get_db)
                                                   │
                                                   ▼
                                          PostgreSQL :5432
```

Two seams matter here:

- **`/api/*` is an invisible second hop.** `frontend/src/api/client.ts` prefixes every call with `/api`, and `frontend/vite.config.ts` rewrites `/api → ''`. But nginx's proxy regex does **not** list `/api`, so `/api/*` falls into `location /` → goes to Vite (:5173) → Vite forwards to uvicorn. So some requests reach FastAPI through Vite and some directly through nginx, depending on which frontend helper was used. This is correct-by-accident while Vite runs, and silently breaks the moment the frontend is a static build.
- **The interview proxy entry is too narrow** (`interview/sessions` only). Any future `/interview/...` route (e.g. a status endpoint) would not be proxied and would fall through to Vite.

#### Socket.IO events

```text
Client (frontend/src/api/socket.ts)                nginx /sockets              Server (socket_handlers.py)
───────────────────────────────────────────────────────────────────────────────────────────────────────────
connect  auth:{token}  (or ?token= fallback)  ──────────────────────────────►  read_token(JWT) → sid_to_user_id
                                                                               active_connections[uid].add(sid)
                                                                               enter_room("user_<uid>")
  ◄──────────  presence:snapshot {online_user_ids}  (to this sid) ────────────
  ◄──────────  presence:update   {user_id, online:true} (skip own sid) ───────
presence:sync  {}                             ──────────────────────────────►  reply presence:snapshot

conversation:join  {conversation_id}          ──────────────────────────────►  is_participant() guard ✔ → enter room
conversation:leave {conversation_id}          ──────────────────────────────►  leave room

message:send  {conversation_id, content}      ──────────────────────────────►  gate: status != failed
                                                                               is_participant() guard ✔
                                                                               MessageService.create → DB
  ◄──────────  message:new {…}  (room=conversation_<id>) ─────────────────────
  ◄──────────  message:error {detail}  (to sender, only if failed/gate) ──────
                                                                               notify_user() per other participant → DB

typing:start {conversation_id}                ──────────────────────────────►  NO is_participant guard  ⚠
  ◄──────────  typing {user_id, is_typing:true}  (room, skip sender) ─────────
typing:stop  {conversation_id}                ──────────────────────────────►  NO is_participant guard  ⚠
  ◄──────────  typing {is_typing:false} (room) ──────────────────────────────

message:read {conversation_id}                ──────────────────────────────►  NO guard, NOT persisted  ⚠
  ◄──────────  unread:update {conversation_id, user_id} (room + own user room)─

disconnect                                     ──────────────────────────────►  drop sid; if last → presence:update offline
```

What this diagram exposes (all already logged as **H1**, listed here for the engineering picture):

- `typing:start` / `typing:stop` / `message:read` (lines 161–196) skip the `is_participant` check that `conversation:join` and `message:send` correctly perform — any authenticated socket can broadcast into any conversation room.
- `message:read` emits `unread:update` but **never writes `is_read` to the DB**, so read state is not durable; a reload loses it. The `Message.is_read` column and the model's per-message boolean can't represent a two-sided read state anyway (see §3).
- `message:send` silently `return`s (no feedback) when the sender is not a participant (line 133-134), whereas it emits `message:error` for the failed-interview gate — inconsistent client feedback.
- The connection registry (`active_connections`, `sid_to_user_id`) is **in-process only**. With more than one uvicorn worker/replica, presence is wrong. Fine for the current single-process target, worth a comment.

---

### 3. Data model and migrations

#### What's good

- **The model is well-indexed and well-constrained** for its size. `USERS` carries `CheckConstraint`s on `interview_status`, non-negative fail count and score bounds (`auth/models.py:20-35`); `friendships` has a self-check `requester_id <> receiver_id` and a status check (`friends/models.py:22-24`); likes/comment-likes have `UNIQUE(post_id,user_id)` (`posts/model.py:34,58`); every FK has `ondelete="CASCADE"` and an index.
- **Search is backed by real indexes** — a GIN FTS index on `to_tsvector('simple', content)` and a GIN `gin_trgm_ops` index (`posts/model.py:10-20`), matching exactly the predicates in `search/service.py:77-80`. No raw string interpolation (see the security review's SQLi note).
- **Counts are `column_property` correlated subqueries** (`posts/model.py:65-67`) rather than denormalized counters, so they cannot drift.
- **Single Alembic head.** The history is messy but resolves to one head, `48fd8fdfa40c`:

```text
7888ed31aac7 ─► 20261128_add_expertise ─┬─► 20261203_add_search_indexes ─► 20261204_add_totp_2fa
                                        │                                          │
                                        │                              20261204_add_interview_failure
                                        │                                          │
                                        └─► cb8fcf154459 ─► b42d9da70a81 ─┐        │
                                                                          ▼        ▼
                                                          20261204_merge_heads ◄──┘
                                                                 │
                        20261205_add_comment_likes ◄─ 85d4a88858e6 ─┤
                                                 e01056ee0249 ───────┤
                                                                 │  ▼
                                                    20261205_merge_heads
                                                                 │
                                    79905cd4d479 ─► 9ca3aff1986b ─► 53ff3da3f9ee ─► 48fd8fdfa40c  (head)
```

#### Risks

- **MEDIUM — autogenerate drift.** `20261205_add_comment_likes.py` has to **re-create** the GIN search indexes (dropped by an earlier autogenerate run), which proves the model and DB can disagree and that `alembic revision --autogenerate` is being used without review. There three back-to-back `add_user_bio` revisions, two of which are no-op `pass` bodies (`9ca3aff1986b`, `53ff3da3f9ee`) — the signature of repeated autogenerate churn.
- **MEDIUM — timestamp type inconsistency.** `posts` uses aware `DateTime(timezone=True)` with `datetime.now(timezone.utc)`, but `chat/models.py` writes **naive** `datetime.utcnow` into `DateTime` columns (`conversations.created_at`, `messages.created_at`, `notifications.created_at`) and `interview` mixes both. Cross-module ordering/serialization will eventually disagree by timezone.
- **MEDIUM — `Message.is_read` models the wrong thing.** Read state is a property of *(message, reader)*, not of the message. A single boolean can only track "the recipient read it" for exactly two-party chats, and even then it is never written today. Any group chat or per-user receipt breaks.
- **LOW — `env.ex.py`** is a stale duplicate of `env.py`; harmless but confusing.
- **LOW — no `alembic check` gate.** Nothing prevents the next autogenerate drop.

#### Recommended changes

1. **Standardize on timezone-aware UTC in chat/interview** (and never `datetime.utcnow`):

```python
# backend/app/modules/chat/models.py:1,13,14,50,61
from datetime import datetime, timezone

def _utcnow() -> datetime:
    return datetime.now(timezone.utc)

# ...created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)
# ...updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, onupdate=_utcnow)
```
Add a migration to `ALTER ... TYPE timestamptz` for the affected columns.

2. **Model read receipts explicitly** if receipts matter; otherwise make it honest:

```python
# backend/app/modules/chat/models.py (replace Message.is_read)
class MessageRead(Base):
    __tablename__ = "message_reads"
    __table_args__ = (UniqueConstraint("message_id", "user_id", name="uq_message_read"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    message_id: Mapped[int] = mapped_column(ForeignKey("messages.id", ondelete="CASCADE"), index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("USERS.id", ondelete="CASCADE"), index=True)
    read_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)
```

3. **Add a drift gate to the workflow** (also becomes a test, §6):

```bash
# CI / pre-merge: fails if the models differ from the latest migration
cd backend/app && alembic upgrade head && alembic check
```

4. **Delete the stale duplicate** and keep heads verified:

```bash
rm backend/app/migration/env.ex.py
cd backend/app && alembic heads   # expect exactly one line
```

---

### 4. Edge cases and failure modes

| Failure mode | Current behavior | Severity |
|---|---|---|
| **Chat network drop** | `socket.ts` reconnects with fresh token; `MessagesPage` re-joins the room on `connect`. But there is no delivery ack, no message queue, and `message:send` has no optimistic/rollback path — a send during a drop is silently lost. | **High** |
| **Expired access token mid-session** | `api.ts` refreshes once and retries; socket auth refreshes then reconnects. Reasonably handled. Edge: two concurrent 401s are coalesced by `refreshPromise`, good. | Low |
| **Expired/invalid 2FA `2fa_token`** | `2fa/login` requires a valid pending token and is rate-limited 5/min. Lockout story is thin (no "too many attempts" counter on the 2FA challenge itself), but not bypassable. | Medium |
| **OAuth error** | `oauth_fail()` redirects to `/login?error=…`; there are **two** definitions of `oauth_fail` in `auth/router.py` (≈`:277` and `:480`) — the second shadows the first, so the earlier one's cookie-clearing may differ. Verify only one survives. | Medium |
| **AI interview service failure** | `ai_service.py` raises `HTTPException(503)` when Cloudflare creds are missing, but `evaluate_answers` calls the LLM over raw `urllib` with **no timeout, no retry, no circuit breaker**; a hung request holds the worker. The LLM also *decides pass/fail from user-authored text* — prompt-injectable gate (see security review). | **High** |
| **Concurrent interview submission** | `record_failure`/`record_pass` use `.with_for_update()` and `submit_answer` rolls back on error — good. But `compute_cooldown_hours` is multiplied by `timedelta(minutes=…)` not hours (`failure_service.py:62`), and the accompanying test expects **hours** (`test_interview_failure.py`) → the gate unlocks 60× too early. | **High** |
| **Concurrent post/comment edits** | No optimistic concurrency (no `If-Match`/version); last write wins. Acceptable for the scope, worth a note. | Low |
| **Account deletion mid-session** | Deletes rows with cascades and clears the avatar, but needs no password (H2) and does not revoke the *socket* session list (the sid map is process memory). | Medium |
| **DB not ready at boot** | Backend `command` runs `alembic upgrade head` immediately; the `depends_on: postgresql: condition: service_healthy` block is commented out, so it relies on `restart: always` to retry. Works, but boot is racy. | Medium |

---

### 5. Frontend structure

#### What's good

- **Modern, dependency-light state.** No Redux/Zustand: small external stores consumed with `useSyncExternalStore` (`api.ts` auth, `socket.ts`, `api/presence.ts`, `hooks/useInterviewCooldown.ts`). The cooldown hook even shares a single 1-second timer across components and idles when no deadline is pending — genuinely nice.
- **Reconnect + token refresh** are centralized in `socket.ts` (`recoverAuth`, throttled to one refresh/3s).
- **Loading/error states exist on the important flows** (feed, explore, search, interview, settings, resets) and API errors are surfaced via `apiError(...)`.

#### Risks

- **MEDIUM — three inconsistent transport layers.** `api/client.ts` prefixes `/api`; `api/api.ts`'s `api()` does **not**; `friends/api.ts` is raw `fetch` with `/friends`. So the same backend is reached three ways, and the `/api` rewrite means half the traffic silently routes nginx → Vite → uvicorn. Consolidate on one client.
- **MEDIUM — chat page is missing its real-time half.** `MessagesPage.tsx` never emits `typing:start`/`typing:stop`/`message:read` (grep for `message:read`/`typing:` in `frontend/src` finds nothing), has no loading/error UI, and no send failure handling. The backend events exist but are unused.
- **MEDIUM — silent error swallowing.** Several pages do `.catch(console.error)` / bare `catch {}` (`FriendsPage.tsx`, `presence.ts`) instead of setting an error state; `FriendsPage.tsx` has no loading state at all.
- **MEDIUM — routing carries dead duplicates** (see §1) and there is no error boundary, so a render throw blanks the app.
- **LOW — no `tsc` in the container.** The frontend Dockerfile runs `npm run dev` (esbuild, no type-check); `npm run build` (`tsc -b`) is never exercised, and `tsconfig` sets `noUnusedLocals`/`noUnusedParameters`, so the first deploy build may surface unused symbols.

#### Recommended changes

1. **One API client.** Make `client.ts` the only transport and delete the raw `api()` / `friends/api.ts` call sites:

```ts
// frontend/src/api/api.ts  — have api() delegate to the client instead of raw fetch
import { client } from './client'
export const api = (endpoint: string, init?: RequestInit) => client.raw(endpoint, init)
```

2. **Wire the chat events the backend already supports** in `MessagesPage.tsx` (this also fixes H1's client half):

```ts
// frontend/src/pages/MessagesPage.tsx (inside the selected-conversation effect)
const onChange = (v: string) => {
    socketManager.emit(v ? 'typing:start' : 'typing:stop', { conversation_id: selectedConversationId })
}
// when messages are viewed:
socketManager.emit('message:read', { conversation_id: selectedConversationId })
```
(Pair this with the server-side `is_participant` guard and persistence noted in §2.)

3. **Add an error boundary** so a component error doesn't blank the app:

```tsx
// frontend/src/main.tsx (wrap <App/>)
class ErrorBoundary extends React.Component<{children: React.ReactNode}, {error: Error | null}> {
  state = { error: null as Error | null }
  static getDerivedStateFromError(error: Error) { return { error } }
  render() { return this.state.error ? <NotFoundPage/> : this.props.children }
}
```

4. **Run the type-checker in the image** so drift can't ship:

```dockerfile
# frontend/Dockerfile — add a build/typecheck stage
RUN npm run build   # tsc -b + vite build (then serve dist, see §7)
```

---

### 6. Testing

#### What's covered

- Exactly one test file: `backend/tests/test_interview_failure.py` (171 lines), stdlib `unittest`, in-memory SQLite, `unittest.mock.patch` for time. It covers the interview failure/cooldown flow, `get_interview_status`, `require_not_failed`, and `serialize_user_interview_fields`.
- It is a **good** test — but note it also encodes the bug: it asserts the cooldown in **hours** while `failure_service.py:62` applies **minutes**, so it should be red. That is the single strongest argument for a real test runner here.

#### What's missing

- No runner (no `pytest.ini`/`pyproject`, no `conftest`, no CI, no `Makefile test` target), so the one test is not automatically run.
- Nothing covers auth (login/refresh/revocation/2FA), authorization (object-level ownership), chat (REST + sockets), posts/comments, friends, search, or the migrations.
- Tests use SQLite while production is PostgreSQL — the FTS/trgm indexes, `with_for_update()` and JSON columns are not exercised by SQLite at all.

#### The 5 most valuable tests to add

1. **Auth session lifecycle** — login → access token works → `logout` (or password change) revokes → the same access token now 401s, and refresh fails. Catches any regression in the `tv` revocation logic that guards the whole app.
2. **Object-level authorization** — user B `DELETE`/`PATCH` user A's post and comment → 403/404; B cannot read A's interview session. Locks in the ownership checks the security review found correct.
3. **Socket authorization** — a non-participant connecting and emitting `message:send` / `typing:start` / `message:read` to a conversation is rejected and produces no `message:new`/`typing`/`unread:update`. This is the regression test for H1.
4. **Interview gate + cooldown** — a user with `interview_status != "passed"` cannot create a post/comment/friend request, and after a recorded failure the retry window is the documented number of **hours** (fixes and pins the `minutes`/`hours` bug).
5. **Search correctness + injection safety** — FTS and trgm both return the expected rows for a query, and a query containing `%`, `_` or `'` neither errors nor matches everything (guards the `escape_like` path).

Plus one **migration test** worth its own line: run `alembic upgrade head` against a throwaway PostgreSQL and assert `alembic check` reports no drift. This is the only thing that will stop the next autogenerate from dropping the GIN indexes again.

Runner suggestion:

```toml
# backend/pyproject.toml (new)
[tool.pytest.ini_options]
testpaths = ["tests"]
```
```make
# Makefile (new target)
test:
	cd backend && python -m pytest -q
```

---

### 7. Deployment

#### What's good

- The pieces exist: `backend/Dockerfile`, `frontend/Dockerfile`, `nginx/Dockerfile`, a compose file, a Makefile, an nginx config with a TLS redirect and rate-limit zone, and an `ssl.sh` entrypoint that generates/reuses a mkcert cert at container start.
- `requirements.txt` is pinned, `.dockerignore`/`.gitignore` are present, and the nginx layer sets `client_max_body_size` and forwards `X-Forwarded-For`/`X-Real-IP` (though the app ignores the latter for rate-limiting — H4).

#### Risks

- **HIGH — the README and the actual system disagree, and the "one command" requirement is not met.** The README (its own "Known Limitations") says Postgres+nginx only, backend/frontend run on the host, and chat has no frontend — all three are false now (compose declares `backend` and `frontend`; `MessagesPage`/`chatApi`/`socket.ts` exist). `make back` and `make front` are documented in the README's command table but **do not exist** in the `Makefile` (only `all/db/restart/down/clean/cleans/fclean/re`). So a fresh user following the README hits missing targets, and there is no single command that brings the whole stack up correctly.
- **HIGH — cannot start without a hand-written `.env`, and the README's path is wrong.** `docker_compose.yml` uses `env_file: .env` (repo root) and `l_env.py` hard-fails at import without `DB`, `EMAIL_USER/PASSWORD`, `SESSION_SECRET` and Google creds. The README tells you to `cp backend/.env.example backend/.env`, but there is **no `backend/.env.example`**; the only template is the root `.env.example`. So `docker compose up` alone cannot work.
- **MEDIUM (H3) — dev settings ship in the "prod" compose.** `backend` command ends `uvicorn main:socket_app … --reload` and every service uses `network_mode: host`. Mounts bind-mount source (`./backend/app:/app`, `./frontend:/app`).
- **MEDIUM (C5) — seeds demo data on every boot.** `alembic upgrade head && python scripts/seed_all.py && uvicorn …` creates `password123` accounts in whatever environment it runs.
- **MEDIUM — nginx serves the Vite dev server, not a build.** `location / → localhost:5173` and the `/api` regex hole mean the "containerized" stack is really a dev stack; a production build (`dist/`) has no server.
- **MEDIUM — boot ordering is racy.** `backend.depends_on.postgresql.condition: service_healthy` is commented out; `backend` depends on `nginx` (cosmetic); migrations run before the DB health gate.
- **LOW — TLS keys are tracked** (C2): `.gitignore` ignores `nginx/ssl/` but `we.key`/`rootCA-key.pem` were committed before the ignore existed.
- **LOW — CI/CD absent.** No GitHub Actions; nothing runs the (single) test or `alembic check`.

#### Recommended changes

1. **Ship a real one-command path and a root template.** Make the template discoverable and the default target do the whole job:

```make
# Makefile  (replace `all: db` and add the missing targets)
all: up

env:
	@test -f .env || cp .env.example .env

up: env
	docker compose -f docker_compose.yml up -d --build

back:
	cd backend/app && alembic upgrade head && uvicorn main:app --reload --port 8000

front:
	cd frontend && npm install && npm run dev
```

2. **Remove the dev-only flags from the compose command** (keep them for a local override file):

```yaml
# docker_compose.yml — backend.command
command: sh -c "alembic upgrade head && uvicorn main:socket_app --host 0.0.0.0 --port 8000"
# move `--reload`, bind-mounts and seed_all.py into docker-compose.override.yml for dev
```

3. **Gate the DB on health** and drop `network_mode: host` in favor of a compose network (or document why host is required):

```yaml
# docker_compose.yml — backend
    depends_on:
      postgresql:
        condition: service_healthy
```
Also forward the proxy headers to uvicorn so the rate limiter (H4) sees the real client:

```yaml
# in the uvicorn command / backend entrypoint
uvicorn main:socket_app --host 0.0.0.0 --port 8000 --proxy-headers --forwarded-allow-ips="*"
```

4. **Give the frontend a production serve path** so nginx is not tied to Vite:

```dockerfile
# frontend/Dockerfile
FROM node:22-slim AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build            # tsc -b && vite build

FROM nginx:alpine
COPY --from=build /app/dist /usr/share/nginx/html
```
…and point `nginx/conf/default.conf`'s `location /` at the static root (or keep 5173 for dev via override).

5. **Add a minimal CI job** so the drift and the tests are enforced:

```yaml
# .github/workflows/ci.yml (new)
name: ci
on: [push, pull_request]
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-python@v5
        with: { python-version: '3.13' }
      - run: pip install -r requirements.txt
      - run: cd backend && python -m pytest -q
```

---

## Top 10 prioritized improvements

Ordered by risk × likelihood of biting an evaluator or a fresh clone. Items marked **(existing)** are already in the earlier review and are only sequenced here.

1. **Rotate and purge the leaked secrets, un-track the TLS/CA private keys (C1, C2).** Highest-impact item; the committed `SESSION_SECRET` is a full auth bypass. Add a real root `.env.example` with placeholders and a documented `cp` step.
2. **Fix the interview cooldown unit bug and turn the existing test green (`failure_service.py:62`).** Change `minutes=` to `hours=`; the repo already contains the failing test that proves it.
3. **Make the app start with one correct command.** Add the missing `make back`/`make front` targets (or delete them from the README), point the README at the real `.env`, and make `make` (or `docker compose up`) bring up DB+backend+frontend+nginx. Reconcile the README with reality (chat frontend exists, containers exist).
4. **Close the socket authorization gap and persist read state (H1).** Add `ConversationService.is_participant` to `typing:start`/`typing:stop`/`message:read` and actually write read receipts (or drop the feature honestly).
5. **Break the `auth` ↔ `interview` import cycle** by moving the borrowed profile fields/serialization into `auth`, then make `interview` import `auth` one-way only.
6. **Stop shipping dev in the "prod" stack (H3, C5).** Remove `--reload` and on-boot `seed_all.py` from the default compose command, move them to an override, and gate `backend` on `postgresql: service_healthy`.
7. **De-duplicate the frontend** (`components/post` vs `components/posts`, and the four dead `*Page` twins) and collapse the three transport layers onto `client.ts`.
8. **Add the error boundary and finish the chat UI's real-time half** — typing/read emits, send-failure handling, loading/error states in `MessagesPage` and `FriendsPage` (the backend events already exist).
9. **Add a test runner and the 5 regression tests from §6, plus an `alembic check` drift gate and a tiny CI job.** This is what stops the GIN-index regression and the next autogenerate surprise.
10. **Harden the AI interview path** — raw-URL LLM calls with no timeout/retry/circuit breaker, and an LLM that decides pass/fail from user text, are both availability and gate-integrity risks. Add timeouts + a deterministic fallback, and treat the LLM as advisory rather than the authorization decision.

### Notes and limitations (engineering review)

- No app, DB, migration, `tsc` or `npm run build` was executed; findings are from source reading. `node_modules` is absent, so the frontend type-check and the duplicate-component usage graph were confirmed by import greps, not by compiling.
- Where line numbers are approximate (e.g. the two `oauth_fail` definitions around `auth/router.py:277` and `:480`) they were read from source but the file is large; confirm before pasting.
- The README is treated as evidence but is demonstrably stale; treat the compose file and the code as the source of truth.
- Cross-references to `C*`/`H*`/`M*`/`L*` point to the earlier review in this same file; this section intentionally does not re-explain them.

---

## QA report (/qa)

**Method.** Live end-to-end browser testing of the running app, not source reading. Fresh `qatest` DB seeded with `backend/app/scripts/seed_all.py`, current code at `HEAD 1798a180`. Stack: `qa-backend` (`uvicorn main:socket_app`, :8000, host network), `qa-frontend` (Vite :5173), `nginx` (HTTPS :8443), `ft_transcendence-postgresql-1`. Two-user tests used two origins for separate cookie jars (bob on `https://localhost:8443`, alice on `https://127.0.0.1:8443`; self-signed cert accepted). This section is **appended only** — no source was changed. Screenshots are in `/home/anas/.firefox-mcp/output/`.

**Two checks could not be completed end-to-end here** (recorded as limits, not failures):
1. **Full Google OAuth login** — needs a real Google account + interactive consent. The redirect itself was verified: `GET /auth/google/login` → `307` to `accounts.google.com/o/oauth2/v2/auth?...&code_challenge_method=S256`.
2. **Password-reset code entry** — the code is emailed and there is no mailbox here. The request path was verified: `POST /auth/send-password` → `200`, a `Reset_Pass` row is created, and the response is enumeration-safe.

### Results by flow

| # | Flow | Result | Notes |
|---|------|--------|-------|
| 1 | Authentication | ✅ Pass (with caveats) | login, logout, wrong-password, register, Google redirect, reset request all work; backend 2FA works end-to-end; **but the 2FA settings UI is never mounted** (B3) |
| 2 | Profile / settings | ✅ Pass | bio edit persists, avatar upload works, password-mismatch + typed-confirm guards fire; expertise not editable (B6) |
| 3 | Posts | ✅ Pass | create → `/post/:id`, edit, delete, feed and detail render; edit/delete missing on feed/explore/detail (B5) |
| 4 | Comments | ✅ Pass | add, nested reply, like, sort (Most insightful/Newest/Oldest), edit own, delete own; server blocks deleting others (`403`, no IDOR) |
| 5 | Friends | ✅ Pass | send, accept, decline, remove, presence (Online/Offline) all verified on both origins |
| 6 | Chat | ⚠️ Pass with issues | real-time delivery + presence verified live; list previews/unread stale until reload, `Socket error:` noise (B7, B8) |
| 7 | Search + notifications | ✅ Pass | user search, post search, click-to-mark-read, "Mark all as read" |
| 8 | Interview | ⚠️ Pass with issues | pass and fail paths work, read-only mode enforced; cooldown unit bug + gate/badge inconsistency (B1, B2) |
| 9 | General (i18n/UX/errors) | ⚠️ Pass with issues | EN/FR/AR (RTL) switch, 375px responsive nav, no console errors on SPA routes; broken footer links + auth-race 401s (B4, B8) |

---

### Bugs, sorted by severity

#### B1 — [High] New/seeded users are forced through the interview gate even though the UI shows them as "Verified"

**Flow:** 1 / 3 / 8
**Files:** `backend/app/modules/auth/router.py:160` (`_has_passed_interview`), `backend/app/scripts/seed_all.py`, `frontend/src/App.tsx:70`, `frontend/src/pages/PostDetailPage.tsx:50`

**Repro.**
1. Seed a fresh DB (`python scripts/seed_all.py`).
2. Log in as any seeded user (e.g. `bob@test.com`).
3. You are redirected to `/interview`, yet on any post/comment the same user renders the "Verified" badge.
4. Register a brand-new user and observe the same split: `USERS.interview_status = 'passed'` (column default) but the app still gates them.

**Expected.** A single source of truth: either the gate and the badge agree, or seeded/demo accounts are pre-verified consistently. A user who shows "Verified" should not be told to take the interview.

**Actual.** `interview_status` defaults to `'passed'` and `seed_all.py` creates **no `InterviewSession` rows**, while `_has_passed_interview` computes `interview_passed` from the presence of a passed `InterviewSession`. The route guard (`App.tsx:70`) keys off the computed `interview_passed` (→ redirect to `/interview`), whereas parts of the UI key off `interview_status === 'passed'` (→ "Verified" badge, e.g. `PostDetailPage.tsx:50`). The two disagree for every seeded account.

**Evidence.** `qa-postlogin-interview.jpg` (fresh login lands on `/interview`), `qa-post-detail.jpg` (same user shows Verified). Related existing finding: H5/C5 (startup seeds known-credential accounts).

**Likely fix (pick one source of truth).** Seed a passed session for demo users:
```python
# backend/app/scripts/seed_all.py  (after users are committed)
from modules.interview.models import InterviewSession
db.add(InterviewSession(user_id=u.id, status="passed"))
```
…or stop defaulting the column and derive the badge from the same `interview_passed` computation the guard uses.

---

#### B2 — [Medium] Interview cooldown label says "1h" but the actual wait is ~1 minute

**Flow:** 8
**File:** `backend/app/modules/interview/failure_service.py:62` (and `:21`)

**Repro.**
1. Fail the interview (answer poorly on all 3 questions).
2. On `/interview/failed` the page says **"Current wait: 1h (doubles to 2h if failed again)"** and "Attempt #1".
3. Read the DB: `select interview_retry_after - now() from "USERS" where username='qatester1';` → `~00:00:42`.

**Expected.** A "1h" cooldown should unlock 1 hour later.

**Actual.** `record_failure` builds the retry time with `timedelta(minutes=cooldown_hours)` (the `hours=` line is commented out), so `cooldown_hours = 1` produces a **1-minute** cooldown. The on-screen countdown correctly ticks down from ~1 minute, contradicting its own label.

**Evidence.** `qa-interview-result.jpg`, DB output above. This is the same defect flagged as engineering item #2; recorded here as the live-observed symptom.

**Likely fix.**
```python
# backend/app/modules/interview/failure_service.py:62
retry_after = now + timedelta(hours=cooldown_hours)   # was: minutes=cooldown_hours
```

---

#### B3 — [Medium] Two-factor authentication cannot be enabled from the UI (component is never rendered)

**Flow:** 1 / 2
**Files:** `frontend/src/components/setting/TwoFactorSection.tsx` (defined), `frontend/src/pages/setting.tsx` (never imports it)

**Repro.**
1. Log in and open `/settings`.
2. Scan the page: only Account, Bio and Password sections render. There is no "Two-factor" / authenticator section anywhere.

**Expected.** Users can turn 2FA on/off from settings.

**Actual.** `TwoFactorSection` exists with full setup/verify/disable logic calling `/auth/2fa/*`, but it is **never imported or mounted** (`grep -rn TwoFactorSection frontend/src` returns only its own definition). The backend flow works end-to-end when hit directly: `POST /auth/2fa/setup` → secret/QR, `POST /auth/2fa/verify-setup` → `totp_enabled: true`, login returns `requires_2fa` + `temp_token`, `POST /auth/2fa/login` → tokens, `POST /auth/2fa/disable` → off. So the entire feature is unreachable through the product.

**Evidence.** `qa-settings.jpg` (no 2FA section). Backend pass verified via API.

**Likely fix.** Import and render the section, passing the props it expects (`enabled`, `hasPassword`, `onStatusChange`):
```tsx
// frontend/src/pages/setting.tsx
import TwoFactorSection from '../components/setting/TwoFactorSection'
...
<TwoFactorSection
  enabled={user.totp_enabled}
  hasPassword={user.has_password}
  onStatusChange={(v) => setUser({ ...user, totp_enabled: v })}
/>
```

---

#### B4 — [Medium] Feed is permanently capped at 20 posts with no "load more"

**Flow:** 3
**Files:** `frontend/src/pages/FeedPage.tsx`, `frontend/src/api/postApi.ts` (`feed()` default `limit: 20`)

**Repro.**
1. Ensure the DB has >20 posts (`GET /posts?limit=100` returns **36**).
2. Open `/feed`. Count the rendered `article` elements → exactly **20**.
3. Scroll to the bottom: there is no "Load more" / pagination control anywhere.

**Expected.** The feed can reach all posts (pagination or infinite scroll).

**Actual.** The client requests the default page of 20 and never requests another page; the backend already supports `?limit=&offset=` (`backend/app/modules/posts/router.py:28`) but the UI never uses it. The remaining 16 posts are only reachable via Explore/search or a direct URL.

**Evidence.** `qa-feed-after-login.jpg`; DOM count = 20.

**Likely fix.** Add an offset-based "Load more" (or IntersectionObserver) in `FeedPage.tsx`:
```ts
const next = await feed({ limit: 20, offset: posts.length })
setPosts(p => [...p, ...next])
```

---

#### B5 — [Medium] Post edit/delete only exists on the profile, not on the feed, explore, or post detail page

**Flow:** 3
**Files:** `frontend/src/components/post/PostCard.tsx` (feed/explore — no actions) vs `frontend/src/components/posts/PostCard.tsx` (profile — has edit/delete)

**Repro.**
1. Open one of your own posts at `/post/:id` (e.g. `/post/31` while logged in as alice).
2. Look for Edit / Delete / overflow ("More options") controls → none.

**Expected.** An author can edit/delete their post from the post page and the feed.

**Actual.** Only the profile's `PostsFeed` renders the author controls; the feed/explore card and the detail page do not. There are **two divergent `PostCard` components**, so the affordances differ by surface (`hasEdit=false`, `hasDelete=false`, `hasMore=false` on `/post/31`).

**Evidence.** `qa-post-detail.jpg`.

**Likely fix.** Repoint all surfaces at one `PostCard` and pass an `isOwner` prop (this is the duplicate component flagged in engineering §1/§7).

---

#### B6 — [Low] Expertise is not editable in settings (only set at registration)

**Flow:** 2
**File:** `frontend/src/pages/setting.tsx` (renders Account, Bio, Password; no expertise field)

**Repro.** Open `/settings` as any user → there is no control to change "Area of expertise", and the profile header keeps the value chosen at signup.

**Expected.** Profile settings let you change your stated expertise.

**Actual.** No UI path exists; the value is fixed at registration (and used to tailor the interview).

---

#### B7 — [Low] Chat: conversation-list previews and per-item unread do not update live for non-open conversations

**Flow:** 6
**Files:** `frontend/src/pages/MessagesPage.tsx`, `frontend/src/api/socket.ts`

**Repro.**
1. Log in as bob on a two-user setup; keep `/messages` open with the alice thread selected.
2. Send a message to that thread → it appears live (this part works ✅).
3. Now send a message into a **different** conversation (bob↔elena). The global sidebar **Messages** badge increments live (2→3), but elena's list row still shows the old preview text and old unread count.
4. Reload `/messages` → the elena row now shows the new message and unread `2`.

**Expected.** A new message updates the affected conversation row (preview + unread) without a reload.

**Actual.** Only the global badge is patched live; per-row state is only corrected on reload.

**Evidence.** `qa-chat-bob.jpg`; before/after DOM + DB (`messages.id=18`) above.

---

#### B8 — [Low] Console `Socket error:` noise and a duplicated 401 auth-race on fresh load

**Flow:** 6 / 9
**Files:** `frontend/src/api/socket.ts:23`, chat data hooks

**Repro.**
1. Load any logged-in page with DevTools open.
2. Console logs `Socket error:` (empty message), then `Socket error: timeout` / `websocket error`.

**Expected.** Clean console; socket connects on first try.

**Actual.** `connect_error` fires with an empty message before the token is available, and on a fresh feed load `/api/chat/conversations` and `/api/chat/notifications?...` return **401 twice** before succeeding on the third try (backend access log confirms `401, 401, 200`). Presence and real-time delivery still work, so it is noise + wasted requests rather than a functional break.

**Evidence.** Backend log excerpt above.

**Likely fix.** Gate the chat/socket hooks on a ready access token (await `tryRefresh()`/auth-ready before the first fetch), and only log `connect_error` when `err.message` is non-empty.

---

#### B9 — [Low] Sidebar/avatar shows a placeholder ("GU") before auth resolves

**Flow:** 1 / 9
**File:** header/auth bootstrap

**Repro.** Hard-reload any page while logged in; for a brief moment the header avatar renders the fallback initials "GU" instead of your avatar, then swaps to the real one.

**Expected.** Skeleton/blank until the user is known.

**Actual.** The literal fallback initials flash. Cosmetic.

---

### Cross-references (already in this review — not re-counted)
- Footer **Privacy Policy** / **Terms of Service** links resolve to `/privacy` and `/terms`, which are commented-out routes → both land on the "Page Not Found" page. Confirmed live (`qa-notfound.jpg`). This is the runtime symptom of **C3**.
- Cooldown unit bug (B2) is engineering item **#2**.
- Seeded-known-credentials / OAuth-over-HTTP (**C5/H5**) is the surrounding class for B1.
- Seeded "…sent you a new message in Chat." notifications do not match the client `parseNotification` pattern, so they don't deep-link (Low, seed-data artifact).

### Health score

**7 / 10.** All nine flows are functionally usable and the core happy paths (auth, posts, comments, friends, real-time chat, search, interview, i18n) work. The score is held down by one onboarding-level **High** defect (B1: the interview gate contradicts the "Verified" badge for every seeded/new account), four **Medium** defects (unreachable 2FA UI, 1-minute-vs-1-hour cooldown, 20-post feed ceiling, missing edit/delete off-profile), and a cluster of **Low** polish/consistency issues. No new **Critical** or data-loss/IDOR issue was found in the user-facing flows — the comment-delete authorization correctly returns `403` when targeting another user's comment.

**Test data note.** To exercise flows 2–8 (which sit behind the interview gate), `InterviewSession(status="passed")` rows were inserted for seeded users 2–8 as a **test fixture**, and alice gained one via a real UI interview pass; `qatester1` (id 9) was left in the real `failed` state. Two-user friendships/messages created during the run remain in the `qatest` database only. No seeded account was deleted.
---

## Product review (/plan-ceo-review)

**Basis.** This review reads `README.md`, `docs/HANDOFF.md`, `TO_DO_LIST.md` and `en.subject.pdf` (v21.2), then checks the *actual* `main` code and the live QA run already recorded in this file. The three docs disagree with each other and with the code — the README and HANDOFF are badly stale (the README still says friends, search, the AI interview and the verified badge are "not implemented"; they are all shipped and working). Everything below is judged against **what the app actually does**, not what the docs claim.

### Verdict

This is a genuinely good student product hiding inside a self-deprecating README. The "calm, verify-your-expertise knowledge network" is a coherent, differentiated idea — not a generic Twitter clone — and the execution (real-time chat, nested comments with sort/likes, friends + presence, full search with filters, notifications, and three-language i18n incl. Arabic RTL) is well above the average 42 transcendence build. The single most important finding is **point math, and it's good news the team doesn't know about**: the README claims 4/14 points, but the code actually implements ~11 modules worth **~15 points** today, with a ~30-minute 2FA UI wiring pushing it to ~16. The project's real risk has flipped from "not enough features" to "the docs undersell it, the demo isn't rehearsed, and three *mandatory* pass/fail requirements are currently broken" — the Privacy/Terms links 404, the browser console throws socket/401 errors, and `docker compose up` doesn't bring up the whole app. The strategic priority is no longer building; it is **reconciling the README with reality, fixing the mandatory reject-risks, and making the AI-verification gate humane (browse read-only first, then verify to write)**. As a demo it's a strong 7.5–8/10; as a submission it's a 6 until the docs and mandatory items are fixed.

---

### 1. The product — who it's for, what it solves, does it cohere?

**Who it's for.** Cross-discipline knowledge workers — the expertise picker (Engineering, Product & Design, Data Science & AI, Business & Strategy) and the copy ("Your knowledge. Verified. Not your follower count.") point at early-career PMs/engineers/designers/data people who want substantive discussion without engagement farming. It is explicitly *not* a consumer social network, and that is the right call for a 42 project.

**Problem it solves.** Engagement-driven feeds reward hot takes over competence. The pitch is: **verify expertise up front (AI interview), then talk in a high-signal feed**, so the timeline is quality-gated rather than follower-gamed.

**Does it add up to one product?** Yes — the loop is tight and thematically unified: *verify → post → discuss (nested comments + likes) → connect (friends) → DM (real-time)*, with the "verified" badge as the spine. It reads as one product, not a feature dump. Two things weaken the coherence:

- **The brand has four names.** `FD Transcendence` (README/footer), `Verity` (the TOTP issuer and the AI-verification framing), `@42` (landing-page mark), and `Dream Team` (browser tab title). Pick one, put it everywhere. `Dream Team` in the tab is a leftover.
- **The product contradicts its own tagline.** The hero says "Not your follower count," but the profile card shows a `followers` stat (hard-coded `0`). Either deliver a real, different signal (verification, expertise, contribution) or drop the follower stat — currently the app argues with itself on the exact screen that's supposed to sell the thesis.

**Recommendation.** Keep the positioning; it's the best thing about the project. Do a 1-hour naming/consistency pass and turn the "verified expertise" concept into a *visible payoff in the feed* (see §4), so the distinguishing idea is felt, not just claimed.

---

### 2. Core user journey — where they drop off or get confused

| Stage | What happens now | Verdict |
|---|---|---|
| **First visit (landing `/`)** | Polished dark landing: `@42`, "Good conversations don't end here", language switch, community/how-it-works sections. Strong first impression. | ✅ Good |
| **Sign up** | Registration validates and creates the account — then **redirects to `/login` with no auto-login**. User must type credentials again immediately. | ⚠️ Friction |
| **First login → interview gate** | A brand-new user is **immediately redirected to `/interview`** and cannot see the product until they pass a 3-question AI interview. | 🔴 Biggest drop-off / demo risk |
| **First post / comment / chat** | Works well: composer → `/post/:id`, nested replies, likes, sort; two-user chat is real-time with presence. | ✅ Good |
| **Coming back** | Notifications land and mark-read works; but the **feed is capped at 20 posts with no load-more**, so returning users can't reach older content from `/feed`. | ⚠️ Weakens retention |
| **Profile read** | Connection/follower counts are **hard-coded `0`** and the bio is a fixed generic sentence, even when the user has friends and a real bio. Makes the app look empty/dead. | 🔴 Confusing |

**Where they drop off:** almost everyone at the interview gate. Requiring proof-of-expertise *before* the user has seen a single post is backwards — it asks for trust before delivering value, and the failure path (read-only + a cooldown) punishes a first-time visitor.

**Recommendation (highest-leverage product fix).** **Flip the gate: let everyone browse read-only immediately; require verification only for *write* actions (post, comment, message, like).** The code already implements the read-only mode — it's just wired to the *failure* state instead of the *default* state. This single change removes the drop-off, makes the product explorable, and still preserves the "verified to contribute" thesis. Add auto-login after registration while you're at it.

---

### 3. Feature by feature — keep / improve / cut

| Feature | Call | One-line reasoning |
|---|---|---|
| **Posts** | **Keep** | The core value; CRUD + feed + likes all work. Improve: edit/delete exist only on the profile card — surface them on `/post/:id` and feed too, and collapse the two divergent `PostCard` components. |
| **Comments** | **Keep** | Nested replies + likes + sort (Most insightful/Newest/Oldest) is stronger than most peers' flat comments; no IDOR on delete. Leave it. |
| **Friends** | **Keep** | Send/accept/decline/remove + online status all verified on two origins. Improve: show the *real* connection count on the profile (it's hardcoded `0`) and delete the vestigial "Follow" copy. |
| **Chat** | **Keep** | Real-time delivery + presence is your best demo moment. Improve: list previews/unread are stale until reload for non-open threads; fix socket auth-race 401s; if you claim "advanced chat", wire the typing/read UI. |
| **Search** | **Keep** | Fully built: type tabs, sort (relevance/recent/popular), date range, expertise filter, has-comments, and pagination. This is a sleeper strength — showcase it. |
| **Notifications** | **Keep** | Broad coverage (posts create/update/delete, likes, comments, replies, friend requests/accepts, chat). Improve: deep-link every type (some seeded chat notifications fall through the parse regex). |
| **Interview (AI)** | **Keep — it's the differentiator** | A real LLM (Cloudflare Workers AI, Llama 3.1 8B) generates questions per expertise and scores answers. Improve *urgently*: flip the gate (read-only first), fix the cooldown unit bug (says 1h, actually 1 min), and never hard-block seeded/demo accounts. |
| **Profile** | **Keep** | Clean layout, avatar, expertise label. Improve: real stats + real bio (both hard-coded now), editable expertise in settings. |
| **2FA** | **Improve (wire it)** | Backend is complete and works end-to-end; the UI component exists but is **never mounted**. Wiring it is ~30 min, removes a dead-code smell, adds a security checkbox, and claims a +1 module. Do not cut — finish. |

**What to cut / de-emphasize:** nothing major. The only candidates are the vestigial **followers count** (contradicts the thesis) and dead UI like the "Follow" button referenced in `TO_DO_LIST.md`. Cut cosmetic leftovers, not features.

---

### 4. What's missing that would make it feel 10× better (and is realistic)

Ordered by reality-for-a-student-team:

1. **Browse-before-you-earn onboarding.** Read-only feed for everyone; a 10-second explainer on *why* verification matters; gate only writes. Biggest perceived-quality jump for near-zero engineering.
2. **Make verification *mean* something in the feed.** Today passing the interview unlocks… posting. Surface the payoff: an "Expert answers" filter, an expertise badge that ranks comments, or "Top verified voices in Product." This turns the gate from a tollbooth into a reason to be there.
3. **Feed pagination / infinite scroll.** The 20-post ceiling is the cheapest retention fix; the backend already supports `limit`/`offset`.
4. **Honest profile numbers + editable expertise.** Real posts/connections counts, real bio, expertise editable in settings. Kills the "empty app" feeling in one pass.
5. **Guided empty states.** When the feed or network is empty, suggest 3 people to connect with and 2 posts to read, instead of a blank panel.
6. **A light "people like you" discovery rail** on Explore (by expertise) — reuses the search you already built; makes a small network feel alive.
7. *(Stretch, only if time)* **Light gamification** — verification streak / "helpful answer" count — could claim the Gamification minor later, but don't start it before the demo is locked.

---

### 5. Subject fit — modules done, partial, missing (and the cheap points)

Reality vs. the README's "4 points." Judged on code + the live QA run. "Verified" = exercised end-to-end in QA.

| Module | Type | Pts | Status | Evidence / note |
|---|---|---:|---|---|
| Framework frontend + backend | Web **Major** | 2 | ✅ Verified | React 19 + FastAPI |
| ORM | Web Minor | 1 | ✅ Verified | SQLAlchemy 2 + Alembic |
| OAuth 2.0 (Google, PKCE) | User Mgmt Minor | 1 | ✅ Verified | 307 redirect w/ PKCE + state verified |
| Real-time WebSockets | Web **Major** | 2 | ✅ Verified | Socket.IO live delivery + presence |
| Users interact (chat+profiles+friends) | Web **Major** | 2 | ✅ Verified | all three verified live |
| Standard user management | User Mgmt **Major** | 2 | ✅ Verified | profile update, avatar, friends+online, profile page |
| Notification system (create/update/delete) | Web Minor | 1 | ✅ Verified | posts/likes/comments/friends/chat coverage |
| Advanced search (filters+sort+pagination) | Web Minor | 1 | ✅ Verified | type/date/expertise/has-comments + sort + pagination |
| Multiple languages (3) | Accessibility Minor | 1 | ✅ Verified | EN/FR/AR + switcher |
| RTL support | Accessibility Minor | 1 | ✅ Verified | Arabic flips `dir="rtl"`, no overflow |
| Custom design system (≥10 components) | Web Minor | 1 | ✅ (document it) | 16 `components/ui/*`, theme palette + Inter/Newsreader + SVG icons |
| **Subtotal, safe & demonstrable** | | **15** | | **Already ≥14** |
| 2FA | User Mgmt Minor | 1 | 🔶 Backend done, UI unmounted | ~30-min wire → +1 (**16**) |
| Advanced chat | Gaming/UX Minor | 1 | 🔶 Partial | typing/read/history yes; **block** + profile-from-chat missing → needs work |
| File upload & management | Web Minor | 1 | 🔶 Partial | avatar only; needs multi-type + preview + progress + delete |
| LLM system interface | AI **Major** | 2 | 🔶 Partial | real Llama call, but no streaming and no router rate-limit → risky as-is; better pitched as **Modules of choice** (AI verification interview) |
| Public API | Web **Major** | 2 | ❌ Not built | only a *guide* in `docs/PUBLIC_API_README.md`; no `public_api` module exists |
| PWA / SSR | Web Minor | 1 | ❌ Not built | no manifest/service worker / no SSR |
| Advanced permissions / org system | User Mgmt Major | 2 | ❌ Not built | no roles/admin |
| Devops (ELK / Prometheus) | Devops Major | 2 | ❌ Not built | out of scope |
| Gaming anything | Gaming Major | 2+ | ❌ N/A | no game; blocks AI-opponent, tournaments, etc. |

**Best points for least work (do these first):**
- **2FA UI** — 1 pt for ~30 min (component already written, just import it). Highest ROI on the board.
- **Document-and-demo what's already built** — search, notifications, i18n, RTL, design system are done but the README doesn't claim them. This is *the* cheapest points: they already exist; you only need the README to say so and the demo to show them.
- **Generalize file upload** — 1 pt: accept documents/PDFs too, add preview + progress + delete. Moderate.
- **Finish advanced chat** — 1 pt: add block-users + click-profile-from-chat to the existing typing/read/history. Moderate.
- **Public API (2)** and **AI Major (2)** are the highest-value *new* builds but also the most expensive; treat as stretch, not baseline.

> ⚠️ **Claim discipline:** the subject scores only modules you can *demonstrate*. 15–16 points are within reach, but rehearse each one. Do **not** overwrite the README from "4" to "16" without verifying every row in the demo — an overclaim you can't show is worse than an honest 15.

---

### 6. Evaluation / demo readiness

**What an evaluator tries first (in order):** clone → `make`/`docker compose up` → open the URL → log in → post → open a second window and chat → skim the README's module table → click Privacy Policy/Terms.

**What can break live (ranked, these are the real reject-risks):**

1. 🔴 **`docker compose up` doesn't start the app.** It only brings up PostgreSQL + nginx; backend and frontend run on the host. The subject requires a **single-command containerised deployment**. This is a mandatory-part reject risk, not a module issue.
2. 🔴 **Privacy Policy / Terms are 404.** The footer links exist but the routes are commented out → "Page Not Found." The subject says missing/inadequate legal pages **result in project rejection**. Highest-severity *easy* fix.
3. 🔴 **Console errors/warnings.** The subject explicitly requires "no warnings or errors about the JavaScript code in the console." Today the feed logs `Socket error:` and makes two 401s before recovering. Must be clean for the demo.
4. 🟠 **The interview gate bounces every seeded/new account.** If the evaluator logs in as a demo user, they're forced to `/interview` and may conclude the app is broken. Have a pre-passed demo account and/or flip the gate to read-only-first.
5. 🟠 **README/instructions are stale.** `make back`/`make all` don't do what the README says; the backend must run `main:socket_app` (not `main:app`) or `/sockets` isn't mounted (HANDOFF confirms). An evaluator following the README will fail to start chat.
6. 🟡 **Cooldown says "1h", lasts ~1 minute** — awkward if you demo the failure/read-only path.
7. 🟡 **Secrets in `.env.example` + committed TLS/CA keys** (C1/C2) — staff may check repo hygiene even if peers don't.
8. 🟡 **Two-user demo needs two cookie jars** — provide a script/instructions so the evaluator can reproduce chat without fumbling.

**The 5-minute demo script (lead with the differentiator, then breadth, then depth):**

| Time | Beat | Say / show |
|---|---|---|
| 0:00 | Landing page | "A knowledge network where expertise is verified — not a follower-count game." Switch language once to prove i18n. |
| 0:30 | Value before toll | Show the **read-only feed** is browsable without an account gate; explain the AI interview is *why* the feed stays high-signal. (After the gate fix this is the actual flow.) |
| 1:00 | Verification | On a fresh account, run the 3-question AI interview (or use a pre-passed account) → **Verified badge** appears. |
| 1:45 | Content loop | Create a post → `/post/:id`; from a second browser, like it, add a **nested reply**; point to the notification. |
| 2:45 | Social graph | From account B send a friend request; accept on A; show **Online** presence dot and the (real) connection count. |
| 3:30 | Real-time chat | Send a message; it lands instantly both sides; show typing indicator + read receipt + live unread badge. |
| 4:00 | Discovery | Search "cache" → show type tabs, date/expertise filters, sort, and pagination; mark notifications read. |
| 4:30 | Settings & wow | Avatar upload; switch **Français → العربية** and show the **RTL flip** (your best "not a toy" moment); enable 2FA with an authenticator (after the 30-min fix). |
| 5:00 | Architecture & points | React + FastAPI + Postgres + Socket.IO; the modules table (verified live); legal pages; team roles. |

Close on the **distinctive idea**, not the feature list — evaluators remember the thesis, not the 11th CRUD endpoint.

---

### 7. UX and polish

- **First impression (strong).** The landing page is genuinely handsome — dark palette, Inter + Newsreader pairing, clear hero, working language switch. Easily top-quartile for the cohort.
- **Consistency (mixed).** Design language is consistent, but: four product names (§1), the "not your follower count" tagline sitting next to a follower count, hard-coded `0` connections/followers and a generic hard-coded bio, and a brief `GU` avatar flash on load. All cheap to fix, all visible.
- **Empty states (good).** "No connections yet", "No pending requests", "Select a conversation", "NO messages yet" all exist and are on-brand. Keep going — add a feed/network empty state with suggested people/posts.
- **Mobile (good).** At 375px the nav collapses to a hamburger, no horizontal overflow, feed and menu both render. No action needed beyond spot-checks.
- **Language (strong).** Three complete languages with a switcher and real RTL mirroring — verified live. This is a selling point; say it out loud in the demo.
- **Onboarding (weakest).** No explanation of *what verification buys you*, and the gate is a wall rather than an invitation. This is the one UX area with real downside; fix via the read-only-first flip and a one-line "why verify?" context card.

---

### Prioritized top-10 (impact × effort)

| # | Action | Impact | Effort | Why now |
|---|---|---|---|---|
| 1 | **Rewrite `README.md` to match reality**: correct module table (~15 pts), feature list, and honest run steps; remove the "not implemented" claims. | **High** | M | Stops the team underselling ~11 points and looking unaware of their own app. |
| 2 | **Make `docker compose up` / `make` start the whole stack** (backend + frontend + db + nginx) in one command. | **High** | M–L | Mandatory requirement; also the first thing an evaluator runs. |
| 3 | **Fix Privacy Policy & Terms** — real pages, live footer links (currently 404). | **High** | S | Explicit pass/fail rejection clause. |
| 4 | **Flip the interview gate to read-only-first**; require verification only to write; don't block seeded/demo accounts. | **High** | M | Removes the #1 drop-off and the biggest live-demo risk. |
| 5 | **Clean the browser console** — fix socket-noise + the 401 auth-race so the demo has zero errors/warnings. | **High** | M | Explicit subject requirement; visible during any demo. |
| 6 | **Wire the 2FA settings UI** (component exists, just mount it). | **High** | S | +1 module point, closes a dead-code gap, security checkbox — ~30 min. |
| 7 | **Add feed pagination / load-more** (`limit`/`offset` already in the API). | Medium | S–M | Fixes the 20-post ceiling; biggest cheap retention/UX win. |
| 8 | **Real profile data** — true posts/connections counts, real bio, editable expertise; remove the fake follower stat. | Medium | S | Kills the "empty app" impression; resolves the tagline contradiction. |
| 9 | **Fix the interview cooldown unit bug** (`minutes` → `hours`). | Medium | S | One-line fix; prevents an embarrassing failure-path demo. |
| 10 | **Harden the demo** — seed a pre-passed account, a two-user chat script, and a rehearsed 5-min walkthrough; then verify each claimed module live. | **High** | S–M | Turns a 7.5 app into a confident demo; claim only what you show. |

**Stretch (only after 1–10 are green):** finish **advanced chat** (block + profile-from-chat) for +1, **generalize file upload** for +1, and optionally pitch the **AI verification interview** as a *Modules of choice* Major (+2) — it's your most original piece and currently unclaimed.

---

## Evaluation readiness (subject + scale)

> **How this was assessed.** The official scale (pasted in the request) is walked
> through **in order**, top to bottom. Each item is judged against `en.subject.pdf`
> (v21.2, text extracted), the actual `main` code at HEAD `1798a180`, the configs,
> `README.md`, `git history`, and the live QA run already recorded earlier in this
> file. Checks that need team members physically present are marked **CAN'T VERIFY**.
> The README is treated as **a claim**, not as truth — where it disagrees with the
> code, the code wins (the README is stale and self-contradictory; see §3).

### Verdict (read this first)

**As the repository stands today, this project fails its own defense — but for
reasons that are almost entirely fixable in under a day, and none of which are about
missing features.** Two independent hard blockers exist:

1. **🔴 INSTANT FAIL — credentials committed to the repository.** `.env.example`
   (tracked) ships **real** secrets, and four private TLS/CA key files are tracked in
   `nginx/ssl/`. The scale is explicit: *"Any credentials, API keys, or sensitive
   information found in the repository (outside of .env) will result in immediate
   project failure."* This alone ends the evaluation with flag **Forbidden /
   Cheat-risk → 0**.
2. **🔴 IMPLICATION OF THE README — the project claims only 4 of the required 14
   points.** The README's own Modules table and "Known Limitations" state that only
   **4 points** are claimable, and that `docker compose up` does **not** start the
   whole app. The scale says: *"If the project does not reach 14 points from
   validated modules, it fails."* An evaluator who reads the README before testing
   reaches for the **Incomplete work** flag.

The features, however, are largely *there*. Judged on the code + the live QA run,
**~11 modules worth ~15 points are actually implemented and demonstrable** today
(16 with a ~30-minute 2FA UI wire-up). So the gap is **not capability — it is
packaging**: stale docs that undersell the app, secrets left in the repo, and a
deployment that doesn't meet the single-command requirement.

**Predicted outcome if defended as-is:** **FAIL**, 0 points, flag **Forbidden
function / credentials in repo** (and secondary **Incomplete work** from the README's
"4 points"). **Predicted outcome after the blockers in §8 are fixed:** **PASS**, with
a comfortable margin over 14 points and up to **+5 bonus** — see §5 and §9.

---

### 1. Preliminaries (section-by-section)

| Scale item | Status | Evidence | Fix |
|---|---|---|---|
| **Team Presence** — all 4–5 members present | **CAN'T VERIFY** | Needs the team present; not inferable from the repo. | Team must attend. If a member is absent, **the review stops** per the scale. |
| **Individual Contributions** — each member explains role + a feature they built | **CAN'T VERIFY** | Git shows 4 real humans (see §2). Whether each can *explain* their part can only be seen live. | Rehearse: each member names one file/feature they wrote and can walk through it. |
| **README Verification** — all required sections present | **PARTIAL** | Present: name/description (L3–35), team + roles (L169–178), project management (L181–195), tech stack + justifications (L196–243), DB schema (L244–268), features + owners (L269–287), modules + points (L288–317), individual contributions (L318–357). **Missing/wrong:** (a) README **claims the modules are NOT done** (contradicts code); (b) it references `con/PROJECT_EXPLAINED.md` which **does not exist** (the folder is `docs/`); (c) the module point total is **wrong (says 4, reality ~15)**. | Rewrite the Modules + Known Limitations + Instructions sections to match reality (§8, blocker B4). |
| **Project Coherence** — two members explain concept, stack, coordination | **CAN'T VERIFY** | Needs the team. Concept itself is coherent (see the Product review above). | Prepare a 2-minute "what/why/stack" answer each. |
| **Git History** — commits from all members, clear messages, distributed work | **PASS** | `git shortlog -sne HEAD`: **258 commits**, 4 distinct humans — `Elkess` 62, `Anel-men` (multiple 42 hosts) 38+16+13+8+8+5+4+3+2+1, `alijr2018`/`abdelali rami` 35+30+2+1, `ayoakouh` 19+7, plus `aboakouh`. Messages are meaningful (`feat(post): redesign create post editor…`, `fix(i18n): correct typo…`). | None. This is a genuine strength — show it. |

---

### 2. General Requirements

| Scale item | Status | Evidence | Fix |
|---|---|---|---|
| **Architecture Components** — Frontend + Backend + Database, all functional | **PASS** | React 19 SPA (`frontend/`), FastAPI backend (`backend/app/main.py`), PostgreSQL via SQLAlchemy+Alembic. All three wired in `docker_compose.yml`. | None. |
| **Deployment** — whole app via **one** container command, no manual steps | **FAIL** | README's own "Known Limitations": *"`docker compose up` starts PostgreSQL and nginx only. The backend and frontend run on the host."* Confirmed: README L74 "Start PostgreSQL (and nginx)" then L84 "Backend" + L105 "Frontend" are separate manual `uvicorn`/`npm` steps. `docker_compose.yml` **does** now define `backend` + `frontend` services, but the default `docker_compose.yml` used by `make` and the instructions are inconsistent, there is **no root `.env`** (compose needs it; README tells you to `cp backend/.env.example backend/.env` — that file **does not exist**), and the back-end `depends_on` for postgres healthcheck is **commented out**. A fresh `make` cannot come up unattended. | See blocker **B2** (§8): ship a real root `.env.example`, fix the `depends_on`, make `make` one command that starts db+backend+frontend+nginx. |
| **Browser Compatibility** — runs in latest Chrome with **no errors/warnings in console** | **FAIL / PARTIAL** | The live QA run earlier in this file recorded console noise: `Socket error:` on feed load plus **two 401s** before the socket auth race resolves (bugs B8). Subject requires a clean console. | Blocker **B5**: fix the socket auth race so no 401/socket errors are logged on a normal browse. |
| **Privacy Policy & Terms of Service** — accessible from app, relevant content, **not placeholder** | **FAIL (rejection clause)** | Footer links exist (`frontend/src/components/footer.tsx:18-19` → `/privacy`, `/terms`), **but the routes are commented out** (`frontend/src/App.tsx:115-116`) and **no page components exist** (`frontend/src/pages/Privacy*.tsx` / `Terms*.tsx` absent). Clicking them 404s. The subject: missing/inadequate legal pages **result in rejection**. | Blocker **B3**: create `Privacy.tsx` + `Terms.tsx`, uncomment the routes. README L161 even claims AI drafted these pages — they were never added. |

---

### 3. Technical Requirements

| Scale item | Status | Evidence | Fix |
|---|---|---|---|
| **Frontend Responsiveness** — clear/usable at ≥2 screen sizes | **PASS** | Prior live QA verified desktop + 375px mobile (nav collapses to hamburger, no horizontal overflow). Tailwind breakpoints throughout (`tailwind.config.js`, responsive classes). | Spot-check live; no action needed. |
| **Styling Solution** — modern CSS framework/library | **PASS** | Tailwind CSS 4 (`frontend/src/index.css` = `@import "tailwindcss";`, `frontend/tailwind.config.js` with custom theme: brand colours + Inter/Newsreader). Not plain CSS. | None. |
| **Environment Variables** — `.env` ignored, `.env.example` present, **no secrets in repo** | **FAIL — INSTANT PROJECT FAILURE** | `.gitignore` **does** ignore `.env` / `.env.*` and un-ignore `!.env.example` ✅ — but `.env.example` (**tracked**) contains **real production secrets**: `SESSION_SECRET=…==`, `CLOUDFLARE_API_TOKEN=cfut_…`, `CLOUDFLARE_ACCOUNT_ID=…`, `EMAIL_PASSWORD="***REMOVED***"`, `GOOGLE_CLIENT_SECRET=GOCSPX-…`. Additionally **four private key files are tracked**: `nginx/ssl/rootCA-key.pem`, `nginx/ssl/rootCA.pem`, `nginx/ssl/we.crt`, `nginx/ssl/we.key`. The scale: secrets in the repo (outside `.env`) = **immediate project failure**. | Blocker **B1** (§8): strip all real values from `.env.example` (placeholders only), `git rm --cached` + `.gitignore` the SSL keys, and **rotate every leaked credential**. |
| **Database Design** — clear schema, well-defined relations | **PASS** | README §Database Schema (L244–268) + SQLAlchemy models with FKs across `users`, `posts`, `comments`, `likes`, `friendships`, `conversations`, `messages`, `notifications`, `interview_sessions`, `refresh_tokens`. Alembic migrations present. | None. |
| **Authentication Security** — email/password, hashed+salted | **PASS** | `backend/app/modules/auth/functions.py:29` `bcrypt.hashpw(..., bcrypt.gensalt())`; `:35` `bcrypt.checkpw`. Passwords never stored plaintext. JWT access + HttpOnly refresh with revocation. | None; be ready to explain bcrypt salt + JWT/refresh design. |
| **Form Validation** — frontend **and** backend | **PASS** | Backend Pydantic (e.g. `auth/schemas.py:14` username `min_length=3, max_length=20`, `:16` password `min_length=8, max_length=72`, `EmailStr`, `field_validator`s, `code` pattern `^\d{6}$`). Frontend validation + error states in the auth/register forms. | None; demo an invalid input returning 422. |
| **Secure Connections** — HTTPS for all backend connections | **PARTIAL** | `nginx/conf/default.conf` terminates TLS (8443, TLSv1.2/1.3) and proxies API + `/sockets`; certs are self-signed → browser warning. **But** the README's own run mode serves the frontend/backend on plain `http://localhost:5173` / `:8000`, bypassing nginx. | Fix B2 so the app is actually served through nginx TLS; note the self-signed warning is acceptable if explained. |

---

### 4. Modules Verification (claim vs. reality)

**This is the crux, and the README is its own worst enemy.**

- The README **claims 4 points** (Modules table L293–317 + "Current point calculation" L308): *"4 points are fully implemented and claimable (framework 2 + ORM 1 + OAuth 1). The remaining modules are in progress and score 0."*
- **Scale check "Module Points — does the README claim ≥14?": ❌ FAIL.** The README claims **4**. The team must have selected modules totaling ≥14 *in the README*, and this is verified **before** testing the implementation. As written, the evaluator reads "4 points" and fails the project on the README alone.

**Reality check (code + live QA) — what is actually demonstrable:**

| Module | Type | Pts | README says | Reality (code + QA) |
|---|---|---:|---|---|
| Framework frontend + backend | Web **Major** | 2 | Implemented | ✅ React 19 + FastAPI — **verified** |
| ORM | Web Minor | 1 | Implemented | ✅ SQLAlchemy 2 + Alembic — **verified** |
| OAuth 2.0 (Google, PKCE) | User Mgmt Minor | 1 | Implemented | ✅ 307 + PKCE + `state` — **verified** |
| Real-time WebSockets | Web **Major** | 2 | "client pending" | ✅ Socket.IO live delivery + presence — **verified** (README wrong) |
| Users interact (chat+profiles+friends) | Web **Major** | 2 | "Partial" | ✅ all three verified live — **verified** (README wrong) |
| Standard user management | User Mgmt **Major** | 2 | "Partial" | ✅ profile update, avatar, friends + online, profile page — **verified** (README wrong) |
| Notifications (create/update/delete) | Web Minor | 1 | "Partial/chat only" | ✅ posts, likes, comments, replies, friends, chat — **verified** (README wrong) |
| Advanced search (filters+sort+page) | Web Minor | 1 | "Planned" | ✅ type/date/expertise/has-comments + sort + pagination (`search/router.py:33-60`) — **verified** (README wrong) |
| Multiple languages (3) | Accessibility Minor | 1 | "Planned" | ✅ EN/FR/AR + switcher (`i18n.tsx:6-8`) — **verified** (README wrong) |
| RTL support | Accessibility Minor | 1 | "Planned" | ✅ Arabic sets `dir="rtl"` (`i18n.tsx:1183`) — **verified** (README wrong) |
| Custom design system (≥10 comps) | Web Minor | 1 | "Planned" | ✅ 16 components in `frontend/src/components/ui/*` + theme palette + icon set — demonstrable |
| **Subtotal, already working** | | **15** | claims **4** | **≥14 already met on the code** |
| 2FA | User Mgmt Minor | 1 | (not listed) | 🔶 Backend complete (`auth/router.py:509-590`), UI component written but **never mounted** → +1 after a ~30-min wire |
| Advanced chat | Gaming/UX Minor | 1 | "Partial" | 🔶 typing/read/history yes; **block + profile-from-chat missing** |
| File upload & management | Web Minor | 1 | "Partial" | 🔶 avatar only; no docs/preview/progress/delete |
| LLM system interface | AI **Major** | 2 | (not listed) | 🔶 real Cloudflare Workers AI Llama-3.1 call, but **no streaming + no router rate-limit** → risky as a straight AI Major |
| Public API | Web **Major** | 2 | — | ❌ Not built (only a *guide* at `docs/PUBLIC_API_README.md`; no `public_api` module) |
| PWA / SSR | Web Minor | 1 | "Planned" | ❌ Not built |
| Advanced permissions / org system | User Mgmt **Major** | 2 | — | ❌ Not built (no roles/admin in `auth/models.py`) |

| Scale item | Status | Evidence | Fix |
|---|---|---|---|
| **Module Points** — README claims ≥14 | **FAIL** | README claims **4** (L308–310). | Blocker **B4**: rewrite the Modules table to claim the **verified ~15**, with per-module demo steps. |
| **Major Modules** — each claimed Major fully works | **PARTIAL** | 4 Majors in the table are effectively done and demonstrable on the code (framework, WebSockets, users-interact, std user mgmt). But the README **does not claim** WebSockets / users-interact / std-usermgmt as done, so an evaluator counting the README gets 1 Major. | Claim them; rehearse each (§7 questions). |
| **Minor Modules** — each claimed Minor fully works | **PARTIAL** | ORM + OAuth done; search/notifications/i18n/RTL/design-system done but **unclaimed**; 2FA/adv-chat/file-upload partial. | Claim the done ones; finish or drop the partial ones. |
| **Code Quality** | **PASS** | Clear `backend/app/modules/*` structure, frontend `components/` + `pages/` split, consistent style, `ui/` atom library. | None. |
| **Technical Decisions** — team can justify choices | **CAN'T VERIFY** | Needs the team; the README §"Why these choices" (L234) is a reasonable basis to rehearse from. | Prepare answers (stack, structure, trade-offs). |
| **Teamwork Evidence** | **PASS** | 258 commits, 4 authors, merge-PR workflow (`Merge pull request #11…`). | None. |
| **Functionality / Stability** | **PARTIAL** | Core flows work (QA: 7/10). Open defects B1–B9: interview gate bounces seeded/new accounts, 2FA UI unmounted, cooldown unit bug (`failure_service.py:62` `minutes` vs `hours`), 20-post feed cap, edit/delete off-profile, privacy/terms 404, stale chat previews, socket/401 noise, `GU` avatar flash. | Fix the visible ones before the demo (§8). |
| **Overall Quality** | **PASS** | Coherent product thesis, real LLM use, live chat, 3 languages + RTL, polished UI. | None. |

---

### 5. README specific check (subject + scale requirements)

| Required by subject/scale | Present? | Note |
|---|---|---|
| Project name & description | ✅ | L3–35 |
| Team members with roles (PO, PM, Tech Lead, Devs) | ✅ | L169–178 (4 members listed) |
| Project management approach | ✅ | L181–195 |
| Technologies with justifications | ✅ | L196–243 |
| Database schema | ✅ | L244–268 |
| Feature list **and who implemented each** | ✅ | L269–287 |
| **Chosen modules + justifications + point calculation** | ⚠️ | Present but **wrong/undersold** (claims 4, reality ~15); no per-module justification text |
| Individual contributions per member | ✅ | L318–357 |
| **Accurate & consistent** | ❌ | Contradicts the code repeatedly (says friends/search/interview/verified badge "not implemented"; broken `con/PROJECT_EXPLAINED.md` link; wrong run steps) |

**Scale item "README complete?": PARTIAL → functionally FAIL on accuracy.** A missing/incomplete README "significantly impacts the evaluation," and here the README actively argues the project is incomplete.

---

### 6. Instant-fail / flag risks (what triggers a flag)

| Flag | Trigger present? | Evidence |
|---|---|---|
| **Cheat / Forbidden function** | ⚠️ **Risk** | Not cheating, but the scale's *credentials-in-repo* clause maps here. Real secrets in `.env.example` + tracked TLS private keys. **This is the #1 flag risk.** |
| **Empty work** | ❌ No | 258 commits, full app present. |
| **Incomplete work** | ⚠️ **Risk** | README self-declares "4 points" and "not a single-command deployment." |
| **Crash** | ❌ Not seen | No crash in QA; minor console/socket noise. |
| **Incomplete group** | ⚠️ Team-dependent | Git shows 4 contributors; requires all present live. |
| **Can't support / explain code** | ⚠️ Team-dependent | Rehearsal needed; code is complex enough that fumbled answers are possible. |

---

### 7. Questions evaluators will likely ask each member

**All members** — *"Explain the project and your role."* Good answer: one-sentence thesis ("a knowledge network where expertise is verified up front so the feed stays high-signal"), the 3-tier stack (React ↔ FastAPI ↔ Postgres, nginx TLS, Socket.IO), and **one feature you personally wrote with its file path.**

**`abrami` (Abdelali Rami)** — backend/auth/infra lead. *"Walk me through auth."* Show `auth/functions.py:29` bcrypt, JWT access + HttpOnly refresh + revocation, OAuth PKCE + `state` (`router.py:304-368`). *"Show me the deployment."* — this is the weak spot: be ready to explain the compose services and why the README say host-run (then fix it).

**`anel-men` (Anas El Mendili)** — frontend/UI. *"Show the design system / i18n / RTL."* Show 16 `ui/` components, `tailwind.config.js` theme, `i18n.tsx` EN/FR/AR, `dir="rtl"` flip. Have the 2FA component ready to show and explain why it isn't mounted.

**`ayoakouh` (Ayoub Akouhar)** — chat/notifications/friends. *"How does real-time work?"* Socket.IO rooms, presence, notification fan-out (`chat/service.py`). *"What's missing in advanced chat?"* (block + profile-from-chat) — answer honestly.

**`Theo` (Abdelhadi Akroud)** — backend/interview. *"How does the AI interview work?"* Cloudflare Workers AI Llama-3.1-8B, question generation per expertise, scoring, pass/fail gate. Be ready for *"why no streaming/rate-limit?"* and the cooldown bug.

**Project-manager / PO questions:** *"How did you split work and review it?"* → the private chat + PR-merge workflow + code-review on auth/schema/proxy changes (README L181–195).

---

### 8. Blockers to fix before evaluation (ordered by failure risk)

| # | Blocker | Risk if unfixed | Fix (snippet/file) |
|---|---|---|---|
| **B1** | **Real secrets committed** (`.env.example` + tracked `nginx/ssl/*.pem`/`*.key`) | **Immediate project failure (0)** | Replace every real value in `.env.example` with placeholders; `git rm --cached nginx/ssl/rootCA-key.pem nginx/ssl/rootCA.pem nginx/ssl/we.crt nginx/ssl/we.key` and add `nginx/ssl/` to `.gitignore`; **rotate** the leaked `SESSION_SECRET`, Cloudflare token, Gmail app password, and Google client secret. |
| **B2** | **`docker compose up` doesn't start the whole app; no root `.env`; README run steps wrong** | **Mandatory-part FAIL** | Ship a root `.env.example`, create `.env` from it, un-comment the backend `depends_on: postgresql: condition: service_healthy`, and make `make` one command bringing up db+backend+frontend+nginx (all services defined in `docker_compose.yml`). |
| **B3** | **Privacy Policy & Terms 404** (routes commented, no pages) | **Explicit rejection clause** | Create `frontend/src/pages/Privacy.tsx` + `Terms.tsx` with real content, and uncomment `frontend/src/App.tsx:115-116`. |
| **B4** | **README claims only 4 points** (undersells ~15) | **Incomplete-work flag / fails ≥14 on paper** | Rewrite the Modules table + point total to claim the verified ~15, with a one-line "how to demo" per module. Do **not** overclaim — only list what you can show. |
| **B5** | **Console errors** (`Socket error:` + two 401s) | **Explicit subject requirement FAIL** | Fix the socket auth race (authenticate the socket with the JWT before/at connect, retry once) so a normal browse logs nothing. |
| **B6** | **Interview gate bounces seeded/new accounts** | Demo dead-ends; looks broken | Either flip to browse-read-only-until-verified (write-gated), or pre-seed a passed demo account + document it. |
| **B7** | **2FA UI unmounted** (`TwoFactorSection.tsx`) | Lost +1 and a dead-code smell | Mount the existing component in Settings (backend `auth/router.py:509-590` already works). |
| **B8** | **Cooldown says 1h, is ~1 min** (`failure_service.py:62`) | Embarrassing failure-path demo | Change the `minutes` unit to `hours`. |
| **B9** | **Feed capped at 20** | Weak demo/retention | Add load-more using the existing `limit`/`offset` API. |

---

### 9. Predicted result

**As the repository stands (defended unchanged):**

- **Result:** **FAIL**
- **Score:** **0**
- **Flag:** **Forbidden function / credentials in the repository** (real secrets in `.env.example` + tracked TLS private keys). Secondary flag: **Incomplete work** (the README itself claims only 4 of 14 points and a non-single-command deployment, and Privacy/Terms 404).
- **Why not just "Incomplete":** the mandatory part is functionally present, but the *credentials-in-repo* clause is an immediate-failure trigger that the evaluator is instructed to enforce, and the README's own "4 points / not deployable" text makes the ≥14 check fail before any feature is tested.

**After fixing B1–B6 (one focused day):**

- **Result:** **PASS**
- **Module score:** **~15 validated** (framework 2 + ORM 1 + OAuth 1 + WebSockets 2 + users-interact 2 + std-user-mgmt 2 + notifications 1 + advanced-search 1 + i18n 1 + RTL 1 + design-system 1), comfortably ≥14. With B7 (2FA) → **16**.
- **Bonus:** up to **+5**. Extra validated modules beyond 14 → 2FA (1) + advanced-chat (1) + file-upload (1) = 3 minor = +3, or pitch the AI verification interview as a *Modules-of-choice* Major (+2) to reach the cap. **Bonus is only counted if the mandatory part is fully clean** — so B1–B5 must be green first.
- **Flag:** **Ok** (and, if the demo lands, a plausible **Outstanding project** note for the coherent thesis + real LLM + live chat + 3-language RTL).

**Bottom line for the team:** you have built ~15 points' worth of product and documented it as ~4. **Don't add features first — spend the next day on B1 (secrets), B2 (one-command deploy), B3 (legal pages), B4 (honest README), B5 (clean console), and B6 (the gate).** Those six items are the entire difference between a 0 and a pass with bonus.

---

# Best-practices review — ft_transcendence

**Scope.** This document judges *how the code is written only* — structure, backend layering, database access, security implementation, frontend patterns, real-time code, code hygiene, and the test/Docker/config files. It deliberately does **not** score features, the product, or the 42 subject. Every entry follows the requested 10-field format. Evidence is `file:line` from the current `main` tree (HEAD `1798a180`) plus the static scans I ran.

**How to read it.** 🟢 = a good practice worth keeping. 🔴 = a problem worth fixing. Priority is about *how much it hurts maintainability/security/scale*, not about how hard it is to change.

**What I could not run.** `python3 -m pytest` cannot run here (`fastapi` isn't installed in this environment) and `npx tsc -b` cannot run (no `node_modules`). Where the report relies on reading code instead of executing it, it says so. The test-suite verdict below is a *static* conclusion and is conclusive on its own (the assertion and the implementation disagree by construction).

---

## Area 1 — Project structure and organization

### [Structure] Domain-module layout (backend)
- **My practice:** Each domain lives under `backend/app/modules/<domain>/` with `router.py`, `service.py` (where present), `schemas.py`, `models.py` — e.g. `modules/friends/{router,service,schemas,models}.py`, `modules/interview/{router,service,ai_service,failure_service,schemas,models}.py`. Routers are registered in one place, `backend/app/main.py:23-29`.
- **Verdict:** 🟢 GREEN FLAG
- **Green flags of my practice:** Clear vertical slices; a reader can find any feature by domain name; new modules follow an obvious template; shared plumbing (`databases.py`, `l_env.py`, `socket_manager.py`) is separated from feature code.
- **Red flags of my practice:** The layout is applied unevenly — `posts` has **no** `service.py` (logic lives in `posts/router.py:16-216`) and `auth` has **no** `service.py` either (`auth/router.py` is 629 lines). So the "standard" only exists for some modules.
- **The good practice:** Apply the slice to every domain, even the big ones. Move the auth flows into `modules/auth/service.py` and let the router only wire HTTP:
  ```python
  # backend/app/modules/auth/service.py
  def login(db: Session, email: str, password: str) -> tuple[str, str] | str:
      ...  # returns ("2fa", temp_token) or ("ok", access_token)
  # backend/app/modules/auth/router.py
  @router.post("/login")
  def login_route(payload: user_login, response: Response, db: Session = Depends(get_db)):
      result = service.login(db, payload.email, payload.password)
      ...
  ```
- **Green flags of the good practice:** Uniform mental model, routers become thin and testable, business rules reusable from sockets/CLI/tests.
- **Red flags of the good practice:** More files and indirection for small features; overkill for a 30-line endpoint.
- **Why it's the good practice:** Separation of concerns — HTTP concerns (status codes, cookies) should not be tangled with business rules (password checks, token version bumps).
- **Why my practice is not good (or is fine):** The structure is genuinely good at the folder level; it just stops at the two modules where it would matter most. Consistency, not the pattern, is the gap.
- **Priority:** Medium

### [Structure] Duplicated and dead frontend files
- **My practice:** The frontend ships **two** `PostCard`s (`components/post/PostCard.tsx` used by pages, and `components/posts/PostCard.tsx` used only by `components/posts/PostsFeed.tsx`), **two** `Avatar`s (`components/Avatar.tsx` used everywhere, `components/ui/Avatar.tsx` only for `getInitials`), and parallel page sets: `pages/Login.tsx` **and** `pages/LoginPage.tsx`, `pages/Reset.tsx`/`reset_pass.tsx`/`ResetPassPage.tsx`, `pages/setting.tsx`/`SettingsPage.tsx`, plus a misspelled `pages/Resgister.tsx`. `App.tsx:8-11` imports the **old** ones, so the `*Page.tsx` twins are dead.
- **Verdict:** 🔴 RED FLAG
- **Green flags of my practice:** The newer `*Page.tsx` files are documented ("CHANGED: ported from abrami's…") and preserve history.
- **Red flags of my practice:** Two sources of truth for the same screen — fixes to one won't reach the other; a reader cannot tell which is live; the dead twins bloat the bundle graph and confuse reviewers. The dead-code scan also flagged `api/commentTree.ts`, `api/is-react-component.ts`, `components/Reset_pass.tsx`, `components/setting/TwoFactorSection.tsx`, `components/posts/ProfilePosts.tsx`, `components/layout/NexusShell.tsx`, `ui/MetaRow.tsx`, `ui/CenteredStatus.tsx`, `ui/IconButton.tsx`, and four `components/discussion/*` files as never imported. `TwoFactorSection.tsx` is the 2FA UI that is never mounted.
- **The good practice:** One component per concept; delete or `git rm` the superseded copy. If a migration is in progress, keep the new one and switch the import in the same commit:
  ```tsx
  // frontend/src/App.tsx
  import Login from './pages/Login'        // keep one
  // delete pages/LoginPage.tsx, pages/ResetPassPage.tsx, pages/SettingsPage.tsx,
  // pages/RegisterPage.tsx, pages/Resgister.tsx, pages/reset_pass.tsx, pages/Reset.tsx
  ```
- **Green flags of the good practice:** Smaller surface, one obvious implementation, less review noise, smaller bundle.
- **Red flags of the good practice:** Deleting files can lose abandoned-but-wanted work — mitigate with a branch/PR you can resurrect.
- **Why it's the good practice:** Single source of truth (DRY). Duplicate components silently drift; the reader pays the cost, and so does the next bug fix.
- **Why my practice is not good (or is fine):** Multiple identical-purpose files are the most expensive kind of duplication because they look authoritative. Two `PostCard`s with slightly different accents (`#6663FD` vs `#6C63FF`) is exactly how UI bugs are born.
- **Priority:** High

### [Structure] Identifier and file naming consistency
- **My practice:** Mixed casing and typos across the codebase: the ORM class is lowercase `class user(Base)` (`auth/models.py:18`) while tables are `USERS`/`Reset_Pass` (`auth/models.py:19,72`) and elsewhere `friendships`/`conversations` lowercase (`friends/models.py:9`, `chat/models.py:11`). Functions read `creat_comm`, `chenge_pass`, `add_avat`, `oath_callback` (`posts/router.py:141`, `auth/router.py:417,433,314`), and files include `Resgister.tsx` and `reset_pass.tsx`.
- **Verdict:** 🔴 RED FLAG
- **Green flags of my practice:** Most *domain* names (`post_content`, `comment_create`, `ConversationService`) are understandable.
- **Red flags of my practice:** Inconsistent conventions force every reader to re-learn names; typos are un-greppable (`creat_comm` won't be found by searching "create_comment"); `class user` shadows the conventional model class name and breaks IDE expectations; mixed table casing means every raw reference must remember which is which.
- **The good practice:** One convention: `PascalCase` classes, `snake_case` functions/vars, lowercase plural snake_case tables, and spell words correctly:
  ```python
  class User(Base):                      # was: user
      __tablename__ = "users"            # was: USERS
  def create_comment(...)                # was: creat_comm
  def change_password(...)              # was: chenge_pass
  ```
- **Green flags of the good practice:** Greppable, predictable, tooling-friendly, new contributors move faster.
- **Red flags of the good practice:** Renaming ORM classes/tables touches imports and migrations — schedule it, don't sprinkle it.
- **Why it's the good practice:** Names are the primary interface of code; predictability is a feature (least surprise).
- **Why my practice is not good (or is fine):** Typos like `creat_comm` are not cosmetic — they make the API surface hard to discover and signal low review rigor.
- **Priority:** Medium

---

## Area 2 — Backend

### [Backend] Auth module is a god router
- **My practice:** `backend/app/modules/auth/router.py` is 629 lines and implements login, register, logout, refresh, password reset (send + verify + reset), OAuth (login + callback + helpers), profile update, bio update, password change, avatar upload, **and** 2FA setup/verify/login/disable — all with DB logic inline. It even defines `oauth_fail` **twice** (`auth/router.py:277` and `:480`) and does function-local imports to dodge circular imports (`auth/router.py:489-491`).
- **Verdict:** 🔴 RED FLAG
- **Green flags of my practice:** The flow logic is correct and the security choices inside are solid (see Area 4); everything is in one place, so it's easy to find today.
- **Red flags of my practice:** Untestable without HTTP; duplicate `oauth_fail` means the first definition is dead and the two redirect targets differ (`/login?error=` vs `/oauth-error?reason=`), which is a live bug waiting; function-local imports hide dependency cycles; 629 lines makes review and merge conflicts expensive.
- **The good practice:** Split by concern and push logic to a service:
  ```python
  # auth/service.py        -> login(), register(), refresh(), reset_password()
  # auth/oauth_service.py  -> build_authorize_url(), handle_callback()
  # auth/avatar_service.py -> save_avatar(), delete_avatar()
  # auth/twofa_service.py  -> setup(), verify(), login(), disable()
  # auth/router.py         -> 4 thin route groups, one oauth_fail() helper
  ```
- **Green flags of the good practice:** Each flow testable in isolation; one `oauth_fail`; circular imports disappear because services import each other's interfaces, not routers.
- **Red flags of the good practice:** More files; a little ceremony for tiny flows.
- **Why it's the good practice:** Single Responsibility — a router's job is transport; auth rules are a domain concern that other callers (sockets, tests) may need.
- **Why my practice is not good (or is fine):** A file this size with duplicated helpers is where subtle auth bugs hide; the duplicate `oauth_fail` already demonstrates the failure mode.
- **Priority:** High

### [Backend] Dependency injection and request-scoped DB sessions
- **My practice:** `get_db()` is a generator dependency that closes the session in `finally` (`databases.py:10-15`), injected everywhere via `Depends(get_db)` (e.g. `posts/router.py:17`, `friends/router.py:17`). Auth is injected with `Depends(get_current_user)` / `require_not_failed` (`auth/session.py:23,53`).
- **Verdict:** 🟢 GREEN FLAG
- **Green flags of my practice:** Correct FastAPI idiom; session lifecycle is explicit and always closed; auth guards are composable dependencies (`get_current_user`, `get_optional_user`, `require_not_failed`); easy to override in tests.
- **Red flags of my practice:** One outlier bypasses DI: `session.py:14` opens its own `SessionLocal()` inside `read_token()` while the same request also holds an injected session — two sessions for one request.
- **The good practice:** Pass the injected session through instead of opening a second one:
  ```python
  def read_token(token: str, db: Session) -> int | None:
      payload = decode_token(token, "access")
      if payload is None: return None
      u = db.get(user, int(payload["sub"]))
      return int(payload["sub"]) if u and u.token == payload["tv"] else None
  ```
- **Green flags of the good practice:** One connection per request, predictable transaction boundaries, no surprise pool pressure.
- **Red flags of the good practice:** None meaningful; passing the session is strictly simpler.
- **Why it's the good practice:** A request should own exactly one unit of work; a second hidden session can read stale data and doubles pool usage.
- **Why my practice is not good (or is fine):** The overall DI design is genuinely good — this is a single leak, not a pattern problem.
- **Priority:** Low

### [Backend] Async endpoints doing synchronous database work
- **My practice:** Many routes are declared `async def` but call the **synchronous** SQLAlchemy `Session` directly — e.g. `create_post` (`posts/router.py:17`) awaits `notify_user` (which does `db.commit()` in a loop over friends, `posts/router.py:23-24`), and the whole chat router is `async def` over sync queries (`chat/router.py:29-131`). The engine is `create_engine(...)` (sync), `databases.py:5`.
- **Verdict:** 🔴 RED FLAG
- **Green flags of my practice:** Endpoints that don't need `await` (e.g. pure reads) are harmless when they're `async`; the code is functionally correct at low load.
- **Red flags of my practice:** `async def` runs on the event loop, so a blocking DB call (and a 15s LLM HTTP call via `urlopen`, `interview/ai_service.py:120`) stalls **every** concurrent request on that worker. Under any concurrency this collapses throughput and can look like a hang.
- **The good practice:** Either make blocking routes plain `def` (FastAPI runs them in a threadpool), or use an async DB stack:
  ```python
  # simplest correct fix: no I/O on the event loop
  @router.post("", response_model=post_response, status_code=201)
  def create_post(payload: post_content, current_user: user = Depends(require_not_failed), db: Session = Depends(get_db)):
      ...
  ```
- **Green flags of the good practice:** `def` + sync SQLAlchemy is the recommended FastAPI pattern; correctness and throughput without rewriting to async drivers.
- **Red flags of the good practice:** Threadpool has a finite size; heavy LLM calls still consume threads — offload long jobs to a background task/queue.
- **Why it's the good practice:** Async is an all-the-way property; mixing sync blocking calls into async handlers defeats its purpose.
- **Why my practice is not good (or is fine):** This is a real performance/correctness footgun, and the fix (drop `async`) is one keyword per route.
- **Priority:** High

### [Backend] Error handling and swallowed exceptions
- **My practice:** Broad `except Exception` blocks swallow or re-raise generically (`auth/router.py:458-460`), and several handlers `print()` then continue (`auth/router.py:206,239,325`, `socket_handlers.py:72`, `chat/service.py:210`). The delete-avatar path logs a warning and returns success. The delete-post 403 detail is literally `"Error"` (`posts/router.py:57`).
- **Verdict:** 🔴 RED FLAG
- **Green flags of my practice:** Several places *do* scope correctly — `except IntegrityError` with `rollback()` in register/like (`auth/router.py:116-118`, `posts/router.py:100-103`) and `except SQLAlchemyError` with rollback in `interview/failure_service.py:74-76`.
- **Red flags of my practice:** `except Exception` hides programming errors; `print` output is unstructured and lost in containers; swallowing a failed notification means the user silently doesn't get notified; cryptic `"Error"` details make the client unable to react.
- **The good practice:** Catch what you can handle; log with context; return actionable `detail`:
  ```python
  import logging
  logger = logging.getLogger(__name__)
  try:
      avatar_file.unlink(missing_ok=True)
  except OSError:
      logger.warning("avatar cleanup failed", extra={"file": str(avatar_file)})
  # ownership failure:
  raise HTTPException(status_code=403, detail="You can only delete your own post")
  ```
- **Green flags of the good practice:** Bugs surface in logs; clients get messages they can show users; the diff stays honest about what failed.
- **Red flags of the good practice:** Structured logging needs setup and a log sink.
- **Why it's the good practice:** Fail fast and fail loudly. Swallowed exceptions turn deterministic bugs into intermittent mysteries.
- **Why my practice is not good (or is fine):** The rollback discipline is good, but the message quality and blanket `except` undercut it.
- **Priority:** Medium

### [Backend] Pydantic validation and response models
- **My practice:** Input schemas use constraints and validators — `posts/schemas.py:6` (`min_length=10, max_length=5000`), `:41,54` comment length + strip validators, `auth/schemas.py:14` username regex, `:16` password 8–72, `:26-33` expertise whitelist, `EmailStr`. Responses declare `model_config = {"from_attributes": True}` (`posts/schemas.py:21,32`).
- **Verdict:** 🟢 GREEN FLAG
- **Green flags of my practice:** Server-side validation is real and enforced (not just client); whitelist validation for expertise prevents bad values; `from_attributes` lets ORM objects serialize cleanly; double-length guard for bcrypt's 72-byte limit.
- **Red flags of my practice:** `auth/schemas.py:2-8` imports `Base`, `mapped_column`, `Mapped`, `relationship`, `column_property`, `bcrypt` — leftovers copied from the models file, so a *schema* file depends on the DB layer. Some response schemas rely on hand-rolled dicts instead (e.g. `/auth/me` returns a literal dict, `auth/router.py:172-183`), so those responses aren't validated or documented.
- **The good practice:** Keep schemas pure and validate every response you return:
  ```python
  # auth/schemas.py  (remove DB imports)
  from pydantic import BaseModel, EmailStr, Field

  class MeResponse(BaseModel):
      id: int
      username: str
      email: EmailStr
      avatar_url: str | None
      interview_passed: bool
  # router: @router.get("/me", response_model=MeResponse)
  ```
- **Green flags of the good practice:** OpenAPI docs stay truthful; a malformed dict becomes a caught 500 instead of silent drift; schemas don't drag SQLAlchemy into the API layer.
- **Red flags of the good practice:** A response model per endpoint is more boilerplate.
- **Why it's the good practice:** Validate at the boundary (input) and contract at the output; both belong to the API layer, not the ORM.
- **Why my practice is not good (or is fine):** Input validation is excellent; the layering leak in `auth/schemas.py` and the untyped `/me` dict are the only blemishes.
- **Priority:** Low

### [Backend] Configuration and environment handling
- **My practice:** `l_env.py` centralizes env reads and fails fast on missing secrets (`l_env.py:18-19,31-33`) — but it also runs a loop that *rewrites* `os.environ` to fix keys with spaces (`l_env.py:8-14`), and `interview/ai_service.py:26-27,164-165` reads `os.getenv("CLOUDFLARE_*")` directly, bypassing `l_env`.
- **Verdict:** 🔴 RED FLAG
- **Green flags of my practice:** Fail-fast on missing config is exactly right; defaults for non-secret values (`EMAIL_PORT`, `FRONTEND_URL`, `CORS_ORIGINS`) are sensible; one module is the obvious config home.
- **Red flags of my practice:** Mutating `os.environ` at import is surprising and order-dependent; sourcing config in two ways means "where is this read?" has no single answer; secrets leak via `.env.example` (Area 4).
- **The good practice:** Use Pydantic `BaseSettings` as the single source, read once, inject everywhere:
  ```python
  # backend/app/config.py
  from pydantic_settings import BaseSettings
  class Settings(BaseSettings):
      db: str
      session_secret: str
      cloudflare_api_token: str
      cloudflare_account_id: str
      class Config: env_file = ".env"
  settings = Settings()
  # ai_service: settings.cloudflare_api_token
  ```
- **Green flags of the good practice:** Typed, validated, documented config; missing values fail at startup; no import-time `os.environ` surgery.
- **Red flags of the good practice:** Adds `pydantic-settings` dependency and a small refactor.
- **Why it's the good practice:** Configuration is a boundary input; it should be parsed and validated in one place, like any other untrusted input.
- **Why my practice is not good (or is fine):** Centralization is half-done; the `os.environ` rewrite is a code smell that signals the `.env` parser is being worked around instead of fixed.
- **Priority:** Medium

### [Backend] Logging
- **My practice:** The backend logs with `print()` — 18 occurrences (`auth/router.py:206,239,325`, `chat/socket_handlers.py:72,97,109,148,175,184,196`, `chat/service.py:210`, `interview/ai_service.py:146,199`). No `logging` import exists anywhere.
- **Verdict:** 🔴 RED FLAG
- **Green flags of my practice:** The messages are useful and include context (user id, room, error).
- **Red flags of my practice:** `print` has no levels, no timestamps, no request id, and no routing to a sink; in Docker it interleaves unpredictably; you cannot turn off debug chatter in production or filter warnings.
- **The good practice:** `logging.getLogger(__name__)` with levels and lazy formatting:
  ```python
  import logging
  logger = logging.getLogger(__name__)
  logger.info("user %s joined room %s", user_id, room)
  logger.warning("notification push failed for user %s", user_id, exc_info=True)
  ```
- **Green flags of the good practice:** Levels, structured output, `exc_info` tracebacks, easy integration with aggregators.
- **Red flags of the good practice:** Needs a one-time `logging.basicConfig`/dictConfig setup.
- **Why it's the good practice:** Observability. Logs are an operational interface; `print` is not.
- **Why my practice is not good (or is fine):** Low effort to fix and high payoff — this is the cheapest quality win in the backend.
- **Priority:** Low

### [Backend] Duplicated AI service setup
- **My practice:** `evaluate_answers` and `generate_questions` each re-read the same env vars, rebuild the same `model`/`url`/`headers`, and call `urlopen` (`interview/ai_service.py:26-31,163-170`). Both contain large commented-out previous implementations (`:77-109`).
- **Verdict:** 🔴 RED FLAG
- **Green flags of my practice:** Output validation is strong (`_validate_questions` enforces exactly 3 distinct non-blank strings, `:8-23`) and the call has a timeout (`:120`).
- **Red flags of my practice:** Duplicated transport code drifts; dead commented code obscures the live path; typos (`pyload`, `Pleas try again`) leak into messages.
- **The good practice:** Extract one client:
  ```python
  def _cf_run(payload: dict) -> dict:
      account, token = settings.cloudflare_account_id, settings.cloudflare_api_token
      req = Request(f"https://api.cloudflare.com/client/v4/accounts/{account}/ai/run/@cf/meta/llama-3.1-8b-instruct",
                    data=json.dumps(payload).encode(), headers={"Authorization": f"Bearer {token}"}, method="POST")
      with urlopen(req, timeout=15) as r: return json.load(r)
  ```
- **Green flags of the good practice:** One place to add retries, metrics, and auth; both features share behavior.
- **Red flags of the good practice:** A shared client needs a clear error contract.
- **Why it's the good practice:** DRY at the integration boundary; provider changes are one edit.
- **Why my practice is not good (or is fine):** Two copies is tolerable; two copies *plus* dead blocks and no shared config is where bugs hide.
- **Priority:** Low

---

## Area 3 — Database

### [Database] Typed models with constraints and indexes
- **My practice:** Models use SQLAlchemy 2 typed `Mapped[...]` columns with real DB constraints: `CheckConstraint` for interview status/score (`auth/models.py:20-32`), friendship self-check and status (`friends/models.py:22-27`), unique pair index using `least/greatest` (`friends/models.py:24-26`), GIN trigram indexes for search (`auth/models.py:33-44`, `posts/model.py:9-21`), and unique like constraints (`posts/model.py:34,58`).
- **Verdict:** 🟢 GREEN FLAG
- **Green flags of my practice:** Constraints enforce invariants at the storage layer (the strongest place); the bidirectional-unique friendship index is a genuinely elegant correctness win; search indexes are purposeful.
- **Red flags of my practice:** Casing is inconsistent (`USERS` vs `friendships`); `ConversationParticipant.__table_args__` is assigned a bare `UniqueConstraint` instead of a tuple (`chat/models.py:27`), which is the wrong shape and fragile.
- **The good practice:** Keep the constraints; normalize casing and tuple shape:
  ```python
  class ConversationParticipant(Base):
      __tablename__ = "conversation_participants"
      __table_args__ = (
          UniqueConstraint("conversation_id", "user_id", name="uq_conversation_participant"),
      )
  ```
- **Green flags of the good practice:** Predictable naming; `__table_args__` always a tuple prevents subtle "constraint silently not created" bugs.
- **Red flags of the good practice:** Renaming tables needs migrations.
- **Why it's the good practice:** The database is the last line of defense; constraints there survive every code path, including scripts and the ORM bypass.
- **Why my practice is not good (or is fine):** This area is a strength. The `__table_args__` shape and casing are the only nits.
- **Priority:** Low

### [Database] `column_property` correlated subqueries on every row
- **My practice:** `Post.like_count`, `Post.comment_count`, and `Comment.like_count` are `column_property(...)` scalar subqueries (`posts/model.py:65-67`). Every `SELECT` of posts/comments embeds a correlated subquery per row.
- **Verdict:** 🔴 RED FLAG
- **Green flags of my practice:** The counts are always available without touching call sites; no N+1 in application code for these fields.
- **Red flags of my practice:** A 50-post feed executes 50 `COUNT(*)` subqueries (plus another for comments) inside one statement — cost grows with the page and with table size; it also fires on endpoints that don't need counts (search serialization reads them too).
- **The good practice:** Compute counts only where needed, or denormalize with a trigger/counter column:
  ```python
  # only on detail endpoints:
  like_count = db.scalar(select(func.count()).where(PostLike.post_id == post.id))
  # or keep a real counter column updated on like/unlike
  ```
- **Green flags of the good practice:** Cheap list queries; counts cost only when requested; denormalized counters make feeds O(1).
- **Red flags of the good practice:** Denormalization adds write-path complexity and a consistency obligation.
- **Why it's the good practice:** Query cost should match the endpoint's needs; per-row subqueries turn a list view into an accidental aggregate.
- **Why my practice is not good (or is fine):** Fine at small scale, but it is the kind of "works on my machine" query that degrades exactly when a demo has real data.
- **Priority:** Medium

### [Database] N+1 in friends and chat list endpoints
- **My practice:** `_to_list_item` calls `db.get(User, other_user_id)` and `_accepted_friend_ids(db, other_user_id)` per friendship (`friends/service.py:198,203`), so `list_friends` issues ~3 queries **per row** (`friends/service.py:253-270`). Chat does the same: `get_conversations` computes `MessageService.unread_count` per conversation and `conversation.last_message` lazily loads **all** messages (`chat/router.py:42`, `chat/models.py:18-20`).
- **Verdict:** 🔴 RED FLAG
- **Green flags of my practice:** The accessors are readable and obvious; correctness is fine.
- **Red flags of my practice:** Cost scales with list size (friends × 3 queries, conversations × full message load) — a 20-friend page can be 60+ queries; `last_message` loading the entire message history is the worst offender.
- **The good practice:** Fetch in bulk / aggregate in SQL:
  ```python
  # last message per conversation
  latest = (select(Message.conversation_id, func.max(Message.id))
            .group_by(Message.conversation_id).subquery())
  # unread counts in one query
  counts = dict(db.execute(select(Message.conversation_id, func.count())
               .where(Message.sender_id != me, Message.is_read.is_(False))
               .group_by(Message.conversation_id)).all())
  ```
- **Green flags of the good practice:** Constant number of queries per request; predictable latency.
- **Red flags of the good practice:** More complex SQL; needs joins/aggregates.
- **Why it's the good practice:** The N+1 problem turns linear UIs into quadratic database work; batching keeps request cost flat.
- **Why my practice is not good (or is fine):** With a handful of demo users it hides; with real usage the inbox is the slowest screen.
- **Priority:** High

### [Database] Naive `datetime.utcnow` and timezone-inconsistent columns
- **My practice:** Chat and notification models use `datetime.utcnow` with plain `DateTime` (no `timezone=True`): `chat/models.py:13-14,50,61`, and `chat/service.py:79`. Elsewhere the code correctly uses `DateTime(timezone=True)` with `datetime.now(timezone.utc)` (`posts/model.py:25`, `auth/models.py:52`, `friends/models.py:17`).
- **Verdict:** 🔴 RED FLAG
- **Green flags of my practice:** The newer modules (posts, auth, friends, interview) are correct and timezone-aware.
- **Red flags of my practice:** Mixed tz handling means `conversation.created_at` and `post.created_at` come back with different awareness; comparisons between them raise or silently misbehave; `datetime.utcnow` is deprecated in 3.12+; serialized times can be off by the server's offset.
- **The good practice:** One rule everywhere:
  ```python
  from datetime import datetime, timezone
  created_at: Mapped[datetime] = mapped_column(
      DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)
  ```
- **Green flags of the good practice:** All timestamps are unambiguous and comparable; one mental model.
- **Red flags of the good practice:** Changing column types needs a migration.
- **Why it's the good practice:** Time without a zone is not a fact; store UTC-aware, format at the edge.
- **Why my practice is not good (or is fine):** Two conventions in one DB is guaranteed to produce a "why is this 2 hours off" bug eventually.
- **Priority:** Medium

### [Database] Transaction and locking discipline (friends)
- **My practice:** Friendship mutations use a `_mutation` context manager that commits on success and rolls back on any exception (`friends/service.py:36-52`), row locks with `with_for_update()` (`:54-73`), and translate only the known unique-violation into a 409 by inspecting the constraint name (`:26-34`).
- **Verdict:** 🟢 GREEN FLAG
- **Green flags of my practice:** Correct transaction boundaries; locking prevents the classic double-accept race; precise `IntegrityError` handling avoids masking unrelated DB errors; `populate_existing=True` avoids stale identity-map reads.
- **Red flags of my practice:** `_saved_response` `expunge`s the row after commit (`:79-88`) — clever but non-obvious; other modules (`posts`, `auth`) use ad-hoc `try/commit/except/rollback` instead, so the pattern isn't shared.
- **The good practice:** Promote this pattern to a shared helper and use it everywhere:
  ```python
  # backend/app/db.py
  @contextmanager
  def transaction(db: Session):
      try:
          yield
          db.commit()
      except Exception:
          db.rollback()
          raise
  ```
- **Green flags of the good practice:** Uniform commit/rollback semantics; one place to add retry-on-deadlock.
- **Red flags of the good practice:** A context manager hides the commit; some developers prefer explicit commits.
- **Why it's the good practice:** Transactions are the unit of correctness; standardizing the begin/commit/rollback contract prevents partial writes.
- **Why my practice is not good (or is fine):** This module is the best-written backend code in the repo; the gap is that its discipline didn't spread.
- **Priority:** Low

### [Database] Migration chain
- **My practice:** Alembic migrations are properly chained from one root (`7888ed31aac7_init.py`), with `merge_heads` revisions for parallel branches (`20261204_merge_heads.py`, `20261205_merge_heads.py`) so `alembic upgrade head` resolves cleanly. `migration/env.py` imports every model and uses `Base.metadata` as `target_metadata`.
- **Verdict:** 🟢 GREEN FLAG
- **Green flags of my practice:** No multiple-head drift; schema is reproducible; model imports in `env.py` mean autogenerate sees all tables.
- **Red flags of my practice:** Churn: three separate `add_user_bio` revisions (`53ff3da…`, `79905cd…`, `9ca3aff…`) and two merge-heads suggest branches were repeatedly cut before a clean base existed; `env.py` opens `engine.connect()` without a transaction around the whole run.
- **The good practice:** Keep one linear line; squash throwaway generated revisions before merging:
  ```bash
  alembic merge -m "merge branches" head1 head2   # only when truly parallel
  ```
- **Green flags of the good practice:** Cleaner history; fewer "why are there 3 bio migrations?" moments.
- **Red flags of the good practice:** Squashing already-applied revisions is risky once deployed.
- **Why it's the good practice:** Migrations are the deploy contract; a clean chain is auditable and reversible.
- **Why my practice is not good (or is fine):** The chain is valid — this is a hygiene note, not a defect.
- **Priority:** Low

---

## Area 4 — Security

### [Security] Password hashing, salting, and timing
- **My practice:** Passwords are hashed with `bcrypt.hashpw(..., bcrypt.gensalt())` and verified with `bcrypt.checkpw` (`auth/functions.py:28-35`), with an explicit 72-byte guard. Login computes against a `DUMMY_HASH` when the account doesn't exist (`auth/router.py:58,66-67`) so timing doesn't reveal registered emails.
- **Verdict:** 🟢 GREEN FLAG
- **Green flags of my practice:** Real salted bcrypt (not SHA/MD5), per-password salt, constant-ish-time handling for unknown users, password length capped to bcrypt's limit before hashing.
- **Red flags of my practice:** `hash_pass` is called on the login path only via the dummy; password-reset codes are also bcrypt-hashed and compared with the same function, which is fine but slow under brute force (mitigated by the 10-attempt cap).
- **The good practice:** Keep bcrypt (or move to Argon2id), and always hash at a fixed cost:
  ```python
  from passlib.context import CryptContext
  pwd = CryptContext(schemes=["argon2"], deprecated="auto")
  pwd.hash(plain); pwd.verify(plain, stored)
  ```
- **Green flags of the good practice:** Memory-hard by default, upgrade path via `needs_update`.
- **Red flags of the good practice:** Argon2 needs a native dependency; migrating hashes requires a rehash-on-login step.
- **Why it's the good practice:** Password storage must be slow and salted so a DB leak isn't an instant credential dump.
- **Why my practice is not good (or is fine):** This is correctly done; the dummy-hash trick is a nice touch most student projects miss.
- **Priority:** Low (keep as-is)

### [Security] JWT design and session revocation
- **My practice:** Access/refresh tokens carry `sub`, `tv` (token version), `type`, `iat`, `exp` (`auth/tokens.py:15`); `decode_token` requires the claims and checks the type (`:30-37`). Refresh is an HttpOnly `SameSite=Lax` cookie scoped to `/auth` (`auth/router.py:78`), and bumping `user.token` revokes outstanding tokens (`auth/router.py:141`, `auth/session.py:35-36`).
- **Verdict:** 🟢 GREEN FLAG
- **Green flags of my practice:** Token-type confusion prevented; expiry enforced; revocation via version counter; cookie is HttpOnly + `Secure` (configurable) + `SameSite`; short access TTL (10 min).
- **Red flags of my practice:** Refresh rotation re-issues but does not invalidate the old refresh until `tv` bumps, so a replay within the 12h window isn't detected; the refresh cookie `path="/auth"` (with a `# why path` comment) means only `/auth/*` sends it, which is fine but undocumented.
- **The good practice:** Rotate refresh tokens with reuse detection:
  ```python
  # on /refresh: issue a new refresh and store its id/jti; if an old jti is
  # presented again, treat as theft -> bump tv and force re-login.
  ```
- **Green flags of the good practice:** Stolen refresh tokens are useless after first use; theft is detectable.
- **Red flags of the good practice:** Needs a refresh-token table and cleanup.
- **Why it's the good practice:** Credentials should be single-use-ish and revocable; rotation limits the blast radius of theft.
- **Why my practice is not good (or is fine):** The core design is solid; rotation is a hardening upgrade, not a bug.
- **Priority:** Low

### [Security] Rate limiting coverage
- **My practice:** `slowapi` limits auth endpoints (8× `5/minute`, `10/minute`, `20/minute` — `auth/router.py:61,98,211,230,243`) and search (`search/router.py:19,33` at `60/minute`). There is **no** limit on `posts`, `chat`, `friends`, or the AI interview routes (grep of `@limiter.limit` shows only auth+search).
- **Verdict:** 🔴 RED FLAG
- **Green flags of my practice:** The sensitive endpoints (login, register, reset, 2FA, search) are protected; limits are sensible.
- **Red flags of my practice:** Post/comment/chat creation, friend spam, and the expensive LLM interview endpoint are unbounded — one script can hammer `POST /interview/sessions` (each triggers a paid external LLM call) or spam notifications to every friend.
- **The good practice:** Add limits to mutating and expensive endpoints, keyed by user:
  ```python
  @router.post("/sessions")
  @limiter.limit("5/minute")
  def create_session(request: Request, ...): ...
  ```
- **Green flags of the good practice:** Protects cost, prevents notification spam, stabilizes the demo under load.
- **Red flags of the good practice:** Per-user keying needs the user resolved before the limiter; limits can annoy legitimate power users.
- **Why it's the good practice:** Least privilege over resources — expensive or spammy actions need a budget.
- **Why my practice is not good (or is fine):** Leaving the *pay-per-call* LLM endpoint unthrottled is the most concrete exposure.
- **Priority:** Medium

### [Security] Secrets committed to the repository
- **My practice:** `.env.example` is tracked and contains **real** values: `SESSION_SECRET=…`, `CLOUDFLARE_API_TOKEN=cfut_…`, `CLOUDFLARE_ACCOUNT_ID=…`, `EMAIL_PASSWORD="iypy…"`, `GOOGLE_CLIENT_SECRET=GOCSPX-…`. Four private key files are also tracked: `nginx/ssl/rootCA-key.pem`, `rootCA.pem`, `we.crt`, `we.key`.
- **Verdict:** 🔴 RED FLAG
- **Green flags of my practice:** `.gitignore` does ignore `.env`/`.env.*` and `.env.example` is the documented template (`README.md:71`); config fails fast if secrets are missing.
- **Red flags of my practice:** Anyone with repo access owns the Cloudflare token, Gmail app password, Google client secret, and TLS private key; these must be treated as compromised. This is the highest-severity item in the review.
- **The good practice:** Placeholders only in the template; untrack keys; rotate everything that leaked:
  ```dotenv
  # .env.example
  SESSION_SECRET=change-me-with-openssl-rand
  CLOUDFLARE_API_TOKEN=
  GOOGLE_CLIENT_SECRET=
  ```
  ```bash
  git rm --cached nginx/ssl/*.pem nginx/ssl/*.crt nginx/ssl/*.key
  printf '\nnginx/ssl/\n' >> .gitignore
  # then rotate the Cloudflare token, Gmail app password, Google secret, and re-key TLS
  ```
- **Green flags of the good practice:** Repo is safe to share; secrets live only in the runner's environment.
- **Red flags of the good practice:** Rotation is disruptive; someone must update the real `.env` and redeploy.
- **Why it's the good practice:** Least privilege and blast-radius control — a repository is copied, forked, and reviewed; it must never be a credential store.
- **Why my practice is not good (or is fine):** This is not a style preference; committed live secrets are an incident. Fix before anything else on this list matters.
- **Priority:** High

### [Security] File upload validation
- **My practice:** Avatar upload checks the extension against a whitelist (`auth/router.py:53,437-438`), verifies magic bytes (`:440-442`), streams in 1 MB chunks while enforcing a 5 MB cap and unlinking on failure (`:447-460`), stores under a random UUID name (`:444`), and deletes the previous file (`:461-463`).
- **Verdict:** 🟢 GREEN FLAG
- **Green flags of my practice:** Extension + content sniffing (defense in depth), streaming size limit (no whole-file buffering), random server-side filename (no path traversal via filename), cleanup on error, old-file deletion.
- **Red flags of my practice:** `MAGIC` only covers PNG/JPEG (fine given the whitelist); no image decoding/re-encode, so a polyglot that begins with PNG bytes but contains script could still be served from `/uploads` if the browser is coaxed; `UPLOAD_DIR` is derived from `__file__` (`:49`) rather than config.
- **The good practice:** Re-encode with Pillow before storing (strips metadata/embedded payloads):
  ```python
  from PIL import Image
  img = Image.open(file.file); img.verify()
  img = Image.open(file.file).convert("RGB"); img.save(dest, "PNG")
  ```
- **Green flags of the good practice:** Only real images survive; EXIF/script polyglots removed.
- **Red flags of the good practice:** Extra dependency and CPU; can reject exotic-but-valid images.
- **Why it's the good practice:** Treat uploaded bytes as hostile; normalize them before they are ever served.
- **Why my practice is not good (or is fine):** This is already well above average — the re-encode is a nice-to-have.
- **Priority:** Low

### [Security] Token passed in the Socket.IO query string
- **My practice:** Socket connect accepts the JWT from `auth` payload **or** falls back to `?token=…` on the query string (`socket_handlers.py:31-35`).
- **Verdict:** 🔴 RED FLAG
- **Green flags of my practice:** The primary path uses the handshake `auth` object; rejecting missing tokens is correct (`:36-41`).
- **Red flags of my practice:** Query strings are logged by proxies (nginx access logs), browser history, and referrers — a token there is a leaked credential; the fallback undermines the safer `auth` path.
- **The good practice:** Auth payload only:
  ```python
  @sio.on("connect")
  async def connect(sid, environ, auth):
      token = (auth or {}).get("token")
      if not token or (uid := read_token(token, db)) is None:
          return False
  ```
- **Green flags of the good practice:** Tokens never appear in URLs; logs stay clean.
- **Red flags of the good practice:** None; the client already sends `auth: (cb) => cb({token})` (`api/socket.ts:17-18`).
- **Why it's the good practice:** Secrets belong in headers/body, never in URLs, because URLs are logged and shared.
- **Why my practice is not good (or is fine):** The fallback exists "just in case" but creates the exact leak the `auth` path avoids.
- **Priority:** Medium

---

## Area 5 — Frontend

### [Frontend] Typed API client layer
- **My practice:** `api/client.ts` wraps `fetch` with a generic `request<T>`, derives `ApiError` with status/data (`client.ts:4-23`), and exports typed `get/post/patch/put/delete`. Feature clients are thin and typed: `chatApi` returns `ConversationResponse[]`, `PaginatedNotificationsResponse`, etc. (`api/chatApi.ts:13-37`), and `types/api.ts` defines the shapes.
- **Verdict:** 🟢 GREEN FLAG
- **Green flags of my practice:** One place to add auth, base path, error normalization; feature modules read like an API spec; 204 handled (`client.ts:19`); errors carry status so callers can branch.
- **Red flags of my practice:** The base path is hard-coded `/api` in `client.ts:18` while the nginx config has no `/api` location (`nginx/conf/default.conf:34`) — it only works because the Vite dev proxy rewrites `/api` (`frontend/vite.config.ts`), so a static production build behind nginx would 404 all API calls. `client.ts:6-7,27-29` use `any` for bodies/error data.
- **The good practice:** Centralize the base path and type the error payload:
  ```ts
  const API_BASE = import.meta.env.VITE_API_BASE ?? '/api'
  type ApiErrorData = { detail?: string }
  post: <T>(endpoint: string, body?: unknown) => request<T>(endpoint, { method: 'POST', body: body ? JSON.stringify(body) : undefined })
  ```
- **Green flags of the good practice:** Works in dev and prod; no `any`; env-configurable.
- **Red flags of the good practice:** Env wiring adds a little config.
- **Why it's the good practice:** The transport layer should be the only place that knows the URL scheme, so deployment changes don't ripple.
- **Why my practice is not good (or is fine):** The abstraction is good; the `/api` coupling is a real deployment hazard and the `any` weakens it.
- **Priority:** Medium

### [Frontend] TypeScript strict mode disabled
- **My practice:** `frontend/tsconfig.app.json` enables `noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch`, `verbatimModuleSyntax` — but **not** `"strict"` (grep for `"strict"` in `tsconfig*.json` returns nothing), so `strictNullChecks`/`noImplicitAny` are off.
- **Verdict:** 🔴 RED FLAG
- **Green flags of my practice:** Several useful checks are on; `verbatimModuleSyntax` and `erasableSyntaxOnly` are modern good choices.
- **Red flags of my practice:** Without `strictNullChecks`, `null`/`undefined` flow freely and the "cannot read property of undefined" class of runtime bugs compiles cleanly; `noImplicitAny` off means untyped parameters silently become `any`.
- **The good practice:** Turn strict on and fix the fallout:
  ```jsonc
  // frontend/tsconfig.app.json
  "strict": true,
  "noUncheckedIndexedAccess": true,
  ```
- **Green flags of the good practice:** Catches a large class of real bugs at compile time; better editor autocomplete.
- **Red flags of the good practice:** Enabling it on an existing codebase surfaces many errors at once — do it module by module if needed.
- **Why it's the good practice:** TypeScript's value *is* the strictness; without it you're writing JavaScript with annotations.
- **Why my practice is not good (or is fine):** For a TypeScript project, strict-off is the single highest-leverage frontend change.
- **Priority:** High

### [Frontend] `any` and boxed primitive types
- **My practice:** 14 `any` occurrences (e.g. `client.ts:7`, `api.ts:69`, `socket.ts:69,75,80`), plus boxed `Boolean`/`Number` in return types: `postApi.ts:167,169` (`{ liked: Boolean; like_count: Number }`).
- **Verdict:** 🔴 RED FLAG
- **Green flags of my practice:** Core domain types (`types/api.ts`, `types/posts.ts`) are well-defined and used.
- **Red flags of my practice:** `any` disables the checker exactly where data crosses the network boundary — the riskiest spot. Boxed `Boolean`/`Number` are objects, not primitives: `x ? ...` behaves differently and `=== true` fails, so this is an actual correctness trap.
- **The good practice:** Use `unknown` at boundaries and primitives in types:
  ```ts
  // postApi.ts
  likeStatus: (postId: number) => client.get<{ liked: boolean; like_count: number }>(`/posts/${postId}/like`),
  // socket.ts
  emit(event: string, payload: Record<string, unknown>): void { ... }
  ```
- **Green flags of the good practice:** Real type safety at the boundary; no boxing surprises.
- **Red flags of the good practice:** `unknown` forces narrowing code — a little more work, much safer.
- **Why it's the good practice:** Types at the edge are a contract with the server; `any` throws the contract away.
- **Why my practice is not good (or is fine):** 14 `any`s is modest for the codebase size, but the boxed `Boolean`/`Number` should be fixed today — it's a two-character change with real bug-prevention value.
- **Priority:** Medium

### [Frontend] Global module store with `useSyncExternalStore`
- **My practice:** Auth state lives in module variables (`api.ts:4-8,33-34`) exposed to React via `useSyncExternalStore` (`api.ts:36-55,62-65`); the cooldown clock is a similar single shared timer store (`hooks/useInterviewCooldown.ts:11-49`).
- **Verdict:** 🟢 GREEN FLAG
- **Green flags of my practice:** Zero-dependency state management; correct subscription semantics; the shared ticker means N mounted countdowns share **one** interval and stop when idle — genuinely thoughtful.
- **Red flags of my practice:** Module-level mutable singletons are hard to reset between tests and can leak across an app remount; `bootstrapping`/`authReady` flags are set outside the React lifecycle, so ordering bugs are possible.
- **The good practice:** Keep the pattern but expose a reset hook for tests and encapsulate flags:
  ```ts
  export function __resetAuthStoreForTests() {
    accessToken = null; currentUser = null; sessionDead = false; authReady = false;
    authListeners.forEach((l) => l())
  }
  ```
- **Green flags of the good practice:** Testable singleton; no hidden state between tests.
- **Red flags of the good practice:** Test-only exports are a mild smell; a context provider would be heavier.
- **Why it's the good practice:** Re-render on external state change is exactly what `useSyncExternalStore` is for; the missing piece is test isolation.
- **Why my practice is not good (or is fine):** This is a solid, dependency-free choice; treat the reset as a small hardening.
- **Priority:** Low

### [Frontend] Data fetching with AbortController and loading/error states
- **My practice:** `SearchPage` aborts in-flight requests on param change (`SearchPage.tsx:83,118`), ignores stale responses (`:102`), tracks `loading`/`errorKind` (`:60-61,84-116`), and distinguishes "query too long" from generic errors.
- **Verdict:** 🟢 GREEN FLAG
- **Green flags of my practice:** No race conditions from stale fetches; explicit loading state; typed error branching; URL is the source of truth for filters (`:51-57`).
- **Red flags of my practice:** This rigor is local — other pages use `.then(...).catch(console.error)` with no loading/abort (`MessagesPage.tsx:39-51`, `FriendsPage.tsx:38-40`, `NotificationSection.tsx:124`).
- **The good practice:** Extract a `useQuery`-style hook (or adopt TanStack Query) and use it everywhere:
  ```ts
  const { data, loading, error } = useApi(() => searchApi.search(params), [params])
  // hook owns AbortController, stale-guard, loading/error
  ```
- **Green flags of the good practice:** Consistent UX, no duplicated fetch boilerplate, centralized retry/caching.
- **Red flags of the good practice:** A custom hook is extra abstraction; TanStack Query adds a dependency.
- **Why it's the good practice:** Fetch lifecycle (start/abort/error/cleanup) is the same problem everywhere; solve it once.
- **Why my practice is not good (or is fine):** `SearchPage` shows the team knows the right pattern — spreading it is the win.
- **Priority:** Medium

### [Frontend] Inconsistent error handling and `console.*`
- **My practice:** 18 `console.*` calls, mostly `.catch(console.error)` with no user-facing result (`MessagesPage.tsx:39,48,51,87,89`, `FriendsPage.tsx:38,40`, `NotificationSection.tsx:124,149`, `socket.ts:21-24`). Some user actions (`handleMessageUser`, `SearchPage.tsx:145-146`) log and silently stop.
- **Verdict:** 🔴 RED FLAG
- **Green flags of my practice:** Errors are at least surfaced in DevTools; the socket logs distinguish transport vs auth errors (`socket.ts:27-31`).
- **Red flags of my practice:** Users get no feedback when something fails (a "message" button that does nothing looks broken); `console.log('Socket connectd')` ships typo'd debug output to production; the subject even requires a clean console.
- **The good practice:** Map API errors to visible UI state and gate debug logs:
  ```ts
  try { await chatApi.createConversation(...) }
  catch (e) { setError(e instanceof ApiError ? e.message : t('Could not start conversation')) }
  // and: if (import.meta.env.DEV) console.debug('socket connected')
  ```
- **Green flags of the good practice:** Users understand failures; production console is quiet; debugging is retained in dev.
- **Red flags of the good practice:** A toast/error component and per-page state add code.
- **Why it's the good practice:** Silent failure is the worst failure; feedback is part of correctness from the user's view.
- **Why my practice is not good (or is fine):** `console.error` in a `.catch` is a placeholder, not handling — and it directly contradicts a clean-console requirement.
- **Priority:** High

### [Frontend] Oversized files and text-keyed i18n
- **My practice:** `i18n.tsx` is 1236 lines holding all three languages in one module, keyed by the **English source string** (`i18n.tsx:13` and entries like `'Feed': 'الرئيسية'`). Other large files: `SearchPage.tsx` 438, `CommentItem.tsx` 408, `NotificationSection.tsx` 380, `TwoFactorSection.tsx` 354.
- **Verdict:** 🔴 RED FLAG
- **Green flags of my practice:** Missing-key fallback to English never crashes the UI (`i18n.tsx:11-12`); `dir`/`lang` are set on `<html>` (`:1183`); translations are actually complete for three languages.
- **Red flags of my practice:** Text-as-key means changing any English word silently orphans every translation (and the fallback hides it); a 1236-line file is merge-conflict bait; large page components mix fetching, formatting, and rendering.
- **The good practice:** Stable keys + one file per language, and split big pages:
  ```ts
  // locales/en.ts
  export default { nav: { feed: 'Feed' } } as const
  // locales/ar.ts
  export default { nav: { feed: 'الرئيسية' } }
  // usage: t('nav.feed')
  ```
- **Green flags of the good practice:** Keys are stable across copy edits; per-language files merge cleanly; missing keys are detectable by diffing key sets.
- **Red flags of the good practice:** Needs a key migration and a type-safe `t()` signature; slightly more setup.
- **Why it's the good practice:** Separation of concerns — copy is data, components are logic; stable keys decouple them.
- **Why my practice is not good (or is fine):** It works today, but the text-key scheme guarantees translation rot the first time someone fixes a typo.
- **Priority:** Medium

### [Frontend] Styling consistency (inline hex vs tokens)
- **My practice:** Most components hard-code hex values in class strings — `bg-[#6c63FF]`, `text-[#F4F4F7]`, `border-[#2E3344]` (`MessageBubble.tsx:17,19`, `ProfileInf.tsx`, `NexusHeader.tsx`, etc.). Tailwind theme tokens exist in `tailwind.config.js` (`brandDark`, `cardDark`, `indigoAccent`).
- **Verdict:** 🔴 RED FLAG
- **Green flags of my practice:** The palette is consistent and attractive; Tailwind is used properly; a theme file exists to hold tokens.
- **Red flags of my practice:** The defined tokens are barely used, so a brand tweak means find-and-replace across dozens of files; near-duplicate hexes (`#6c63FF` vs `#6C63FF` vs `#6663FD`) drift; no single source of truth for color.
- **The good practice:** Use the tokens (or CSS variables) everywhere:
  ```tsx
  <div className="bg-indigoAccent text-white rounded-2xl">
  // tailwind.config.js already defines indigoAccent: '#6366f1'
  ```
- **Green flags of the good practice:** Rebrand is one file; consistency enforced by the compiler/theme.
- **Red flags of the good practice:** Requires a one-time sweep; arbitrary one-off values become slightly less convenient.
- **Why it's the good practice:** DRY for design — a design token is the styling equivalent of a constant.
- **Why my practice is not good (or is fine):** Visual consistency is currently good *by discipline*, not by construction, so it will erode.
- **Priority:** Low

---

## Area 6 — Real-time (Socket.IO)

### [Real-time] Connection authentication
- **My practice:** `connect` requires a token, resolves the user, rejects unknown users, tracks `sid → user_id`, joins a per-user room, and emits an initial presence snapshot (`socket_handlers.py:26-58`). Each conversation operation re-checks participation (`:81-97,133-134`).
- **Verdict:** 🟢 GREEN FLAG
- **Green flags of my practice:** Unauthenticated sockets are refused; per-event authorization (not just connect-time); user rooms make targeted emits easy; write actions respect `require_not_failed`-equivalent checks (`:125-132`).
- **Red flags of my practice:** Token also accepted from the query string (see Area 4); no re-validation if the user's token version changes mid-session.
- **The good practice:** Keep per-event checks; drop the query fallback and re-check revocation on sensitive events:
  ```python
  if not ConversationService.is_participant(db, conversation_id, user_id):
      return  # already done — good
  ```
- **Green flags of the good practice:** Belt-and-suspenders authorization; a stale socket can't act on revoked permissions.
- **Red flags of the good practice:** A DB check per event adds latency; cache participation briefly.
- **Why it's the good practice:** Never trust the handshake alone — authorize each action (least privilege).
- **Why my practice is not good (or is fine):** Auth is well done; the query-string fallback is the only real weakness.
- **Priority:** Low

### [Real-time] In-memory presence dictionaries (single-worker assumption)
- **My practice:** Online state lives in module-level dicts `active_connections` and `sid_to_user_id` (`socket_handlers.py:10-12`), queried by `get_online_user_ids()`/`is_user_online()`.
- **Verdict:** 🔴 RED FLAG
- **Green flags of my practice:** Simple and fast; correct for a single process; disconnect cleanup is handled (`:61-72`).
- **Red flags of my practice:** With more than one worker/container (uvicorn `--workers`, or scaling Docker), each process has its own dict — presence, rooms and notifications silently split-brain; a user connected to worker A appears offline to worker B. This is invisible until you scale.
- **The good practice:** Move presence to a shared store (Redis) or use Socket.IO's `AsyncRedisManager`:
  ```python
  mgr = socketio.AsyncRedisManager("redis://localhost:6379")
  sio = socketio.AsyncServer(client_manager=mgr, async_mode="asgi")
  async def is_user_online(uid): return bool(await mgr.redis.exists(f"online:{uid}"))
  ```
- **Green flags of the good practice:** Correct across replicas; rooms/presence shared; standard scaling path.
- **Red flags of the good practice:** Adds Redis; more moving parts; TTL/heartbeat logic to get right.
- **Why it's the good practice:** Shared mutable state belongs in a shared system of record, not in one process's memory.
- **Why my practice is not good (or is fine):** Fine for the current single-worker demo; document the assumption or it becomes a production trap.
- **Priority:** Medium

### [Real-time] Disconnect cleanup
- **My practice:** `disconnect` removes the sid from `sid_to_user_id` and `active_connections`, deletes the empty set, and emits an offline presence update only when the last socket for that user leaves (`socket_handlers.py:61-72`).
- **Verdict:** 🟢 GREEN FLAG
- **Green flags of my practice:** Handles multiple tabs/sockets per user (only flips offline when the set empties); no leak of dead sids; presence update is targeted.
- **Red flags of my practice:** Uses `print` (`:72`); if a process crashes, its dict entries never clear (no TTL/reaper).
- **The good practice:** Same cleanup plus a heartbeat TTL in the shared store (ties into the Redis move above).
- **Green flags of the good practice:** Crash-safe presence.
- **Red flags of the good practice:** Requires the store.
- **Why it's the good practice:** Resource cleanup and accurate presence are the same problem; handle crashes too.
- **Why my practice is not good (or is fine):** The set-counting logic is exactly right — a small piece of real craft.
- **Priority:** Low

### [Real-time] Client reconnect and auth recovery
- **My practice:** The socket client passes a dynamic `auth` callback so reconnects pick up the latest access token (`api/socket.ts:17-19`), distinguishes transport errors from auth errors (`:23-31`), and refreshes the session once with a 3-second debounce before reconnecting (`:35-51`).
- **Verdict:** 🟢 GREEN FLAG
- **Green flags of my practice:** Reconnects always carry a fresh token (avoids the 401 storm); debounce prevents refresh loops; transport errors are left to Socket.IO's backoff instead of being treated as auth failures.
- **Red flags of my practice:** Debug `console.log`/`console.error` in the hot path (`:21-24`); the 3s magic number is unexplained; no jitter/backoff customization.
- **The good practice:** Keep it; gate logs and name the constant:
  ```ts
  const AUTH_REFRESH_DEBOUNCE_MS = 3_000
  if (import.meta.env.DEV) console.debug('socket connected')
  ```
- **Green flags of the good practice:** Quiet production, self-documenting constant.
- **Red flags of the good practice:** None.
- **Why it's the good practice:** Reconnection is where auth state goes stale; refreshing under a debounce is the correct, robust pattern.
- **Why my practice is not good (or is fine):** This is a strong implementation; only the logging/constant are nits.
- **Priority:** Low

### [Real-time] Event naming consistency
- **My practice:** Events are namespaced (`presence:snapshot`, `presence:update`, `conversation:join`, `message:send`, `message:new`, `unread:update`) but the server listens to `typing:start`/`typing:stop` yet emits `typing` with an `is_typing` flag (`socket_handlers.py:161-184`), and rooms use ad-hoc f-strings (`f"conversation_{id}"`, `f"user_{id}"`).
- **Verdict:** 🔴 RED FLAG
- **Green flags of my practice:** The `verb:entity` convention is mostly followed; the client mirrors the same names.
- **Red flags of my practice:** Asymmetric `typing:start` → `typing` makes the protocol harder to reason about; room names are string-built in many places, so a typo silently creates a room nobody is in.
- **The good practice:** Define event and room constants in one shared place:
  ```python
  class Events:
      TYPING_START = "typing:start"
      TYPING_STOP = "typing:stop"
  def user_room(uid: int) -> str: return f"user_{uid}"
  def conversation_room(cid: int) -> str: return f"conversation_{cid}"
  ```
- **Green flags of the good practice:** Compile-time-safe (TS) / single source (Python); no silent typos; easier to document the protocol.
- **Red flags of the good practice:** One more module; the Python and TS constants must be kept in sync manually.
- **Why it's the good practice:** A realtime protocol is an interface — name it once (single source of truth).
- **Why my practice is not good (or is fine):** Mostly fine; the `typing` asymmetry and string rooms are the drift risks.
- **Priority:** Low

---

## Area 7 — Code quality

### [Quality] Dead and commented-out code
- **My practice:** Large commented blocks remain: **half** of `friends/service.py` is the old implementation (`friends/service.py:282-527`), `chat/router.py` ends with a 38-line tutorial (`:134-172`), `interview/ai_service.py` keeps a dead prompt/body (`:77-109`), and `auth/router.py` has commented handlers (`:146-150,219-227`). The frontend has the dead `*Page.tsx` twins and several unused components (Area 1).
- **Verdict:** 🔴 RED FLAG
- **Green flags of my practice:** Nothing was deleted prematurely during development, so history/ideas are preserved in the file.
- **Red flags of my practice:** Readers can't tell live from dead code; the duplicate commented `friends` service doubles the file's length; it grows the diff and hides the real implementation; git already preserves history, so the comments add nothing version control doesn't.
- **The good practice:** Delete it; rely on git:
  ```bash
  # remove friends/service.py:282-527, chat/router.py:134-172, ai_service.py:77-109
  git log -S "old implementation"   # recover if ever needed
  ```
- **Green flags of the good practice:** Files shrink by hundreds of lines; review is faster; no stale-as-truth risk.
- **Red flags of the good practice:** Someone must be confident it's dead — the dead-code scan and tests help.
- **Why it's the good practice:** Code is read far more than written; dead code taxes every reader forever.
- **Why my practice is not good (or is fine):** Keeping paragraphs of dead code in a *service* file is the clearest maintainability drag in the repo.
- **Priority:** High

### [Quality] Noise comments and misspelled user-facing strings
- **My practice:** Placeholder comments (`# pass`, `# why path`, `# why 32`, `# why not .delete ???`) remain in shipped code (`auth/router.py:63,78,186,306`). User-facing errors contain typos: `"Post no found"`, `"User no found"`, `"unsupported frinedship state"`, `"Only the reciever may response"` (`friends/service.py:117,131`), `"Pleas try again"` (`ai_service.py:196`).
- **Verdict:** 🔴 RED FLAG
- **Green flags of my practice:** Some comments explain *why* and are excellent (e.g. `_saved_response`'s docstring, `chat/models.py:69-70` cascade explanation).
- **Red flags of my practice:** `# why …` shows unresolved questions left in production; typos in API `detail` strings surface directly to users and in logs; `# pass` is pure noise.
- **The good practice:** Remove placeholders; fix copy; keep only *why* comments:
  ```python
  raise HTTPException(status_code=404, detail="Post not found")
  raise HTTPException(status_code=409, detail="Unsupported friendship state")
  ```
- **Green flags of the good practice:** Professional API messages; comments carry signal.
- **Red flags of the good practice:** None.
- **Why it's the good practice:** Comments should explain intent, not mark TODO-in-public; error text is part of the product surface.
- **Why my practice is not good (or is fine):** Typos in user-visible errors are a credibility issue and trivial to fix.
- **Priority:** Low

### [Quality] Consistency of query style (`db.query` vs `select`)
- **My practice:** The codebase mixes legacy `db.query(...)` (8 uses, e.g. `interview/failure_service.py:45-50,82-87`, `interview/service.py:47-53`) with SQLAlchemy 2 `select()` (73 uses elsewhere).
- **Verdict:** 🔴 RED FLAG
- **Green flags of my practice:** The majority already uses modern `select()`; new code trends correct.
- **Red flags of my practice:** Two mental models for the same task; `db.query` is legacy in SQLAlchemy 2; reviewers must context-switch; some helpers are typed against `Query` semantics and others against `Select`.
- **The good practice:** Standardize on `select()`:
  ```python
  db_user = db.scalars(select(User).where(User.id == user_id).with_for_update()).first()
  ```
- **Green flags of the good practice:** One idiom; future-proof with SQLAlchemy 2; consistent typing.
- **Red flags of the good practice:** A mechanical rewrite with small regression risk.
- **Why it's the good practice:** Consistency lowers cognitive load; a codebase should have one way to do a common thing.
- **Why my practice is not good (or is fine):** Functionally fine, but the split signals the code was written by people at different times without a convention.
- **Priority:** Low

### [Quality] Linting and formatting
- **My practice:** ESLint is configured with TypeScript + react-hooks + react-refresh (`frontend/eslint.config.js`) and `npm run lint` exists (`package.json`). There is **no** Python linter/formatter (no ruff/black/flake8 config) and no pre-commit hooks or CI.
- **Verdict:** 🔴 RED FLAG
- **Green flags of my practice:** Frontend linting is real and modern (flat config, type-aware rules); a `lint` script exists.
- **Red flags of my practice:** Backend has zero automated style/quality enforcement, so import ordering, unused imports (`auth/schemas.py:2-8`), and typos aren't caught; nothing runs on commit, so drift is guaranteed.
- **The good practice:** Add ruff + pre-commit and run both linters in CI:
  ```toml
  # pyproject.toml
  [tool.ruff]
  line-length = 100
  [tool.ruff.lint]
  select = ["E", "F", "I", "UP", "B"]
  ```
  ```yaml
  # .pre-commit-config.yaml
  repos:
    - repo: https://github.com/astral-sh/ruff-pre-commit
      rev: v0.6.0
      hooks: [{id: ruff, args: [--fix]}]
  ```
- **Green flags of the good practice:** Catches unused imports/bugs/style automatically; consistent diffs; CI blocks regressions.
- **Red flags of the good practice:** Initial lint pass will report many issues; tooling adds a setup step.
- **Why it's the good practice:** Machines are better than humans at enforcing mechanics; reviewers should spend time on design, not spacing.
- **Why my practice is not good (or is fine):** The frontend half is done; the backend half is the gap, and it's exactly where the dead imports and typos live.
- **Priority:** Medium

---

## Area 8 — Testing, Docker and config

### [Testing] Test suite scope, portability, and correctness
- **My practice:** There is exactly **one** test file, `backend/tests/test_interview_failure.py` (171 lines), covering only interview cooldown/failure logic. It bootstraps imports via a `sys.path.insert` hack (`:7-9`) and builds an in-memory SQLite DB (`:31-35`). Its assertions contradict the current implementation: it expects `compute_cooldown_hours(1) == 24` (`:52-55`), but `compute_cooldown_hours` returns `BASE_COOLDOWN_HOURS * (1 << 0)` with `BASE_COOLDOWN_HOURS = 1` (`interview/failure_service.py:9,21-25`) → **1**; and it expects a 24h `remaining_seconds`, while `record_failure` uses `timedelta(minutes=cooldown_hours)` (`:62`) → **1 minute**.
- **Verdict:** 🔴 RED FLAG
- **Green flags of my practice:** The tests that exist are meaningful (they encode the *intended* doubling behavior and the 429/403 guards), use an isolated in-memory DB, and mock the external LLM (`:149`).
- **Red flags of my practice:** Coverage is one module out of six; no tests for auth, posts, chat, friends, or search (the highest-risk areas). The `sys.path` hack and SQLite make the suite fragile and non-representative (Postgres-specific indexes/constraints). Most importantly, **the single suite cannot pass against the code** — so "tests green" is false and would hide the cooldown bug rather than catch it.
- **The good practice:** Use pytest + fixtures, test against Postgres (or a dockerized DB), and align the constant:
  ```python
  # failure_service.py — make code match the documented 24h base
  BASE_COOLDOWN_HOURS = 24
  ...
  db_user.interview_retry_after = current_now + timedelta(hours=cooldown_hours)  # not minutes
  ```
  ```python
  # conftest.py
  @pytest.fixture
  def db():
      Base.metadata.create_all(engine); s = SessionLocal()
      yield s; s.rollback(); s.close()
  ```
- **Green flags of the good practice:** Tests actually catch regressions; Postgres parity means constraints/indexes are exercised; fixtures remove the import hack.
- **Red flags of the good practice:** A real DB in tests is slower and needs Docker in CI.
- **Why it's the good practice:** Tests are only valuable if they pass when the code is right and fail when it's wrong; a self-contradicting suite is worse than none because it gives false confidence.
- **Why my practice is not good (or is fine):** The intent is right, but a suite that can't go green (and covers 1/6 of the app) doesn't protect anything — and it's currently masking a real bug.
- **Priority:** High

### [Docker] Backend and frontend images
- **My practice:** Backend: single-stage `python:3.13-slim`, `pip install -r requirements.txt`, `COPY backend/app .`, runs `alembic upgrade head && uvicorn …` as root (`backend/Dockerfile`). Frontend: `node:22-slim`, `npm ci`, `COPY . .`, `CMD ["npm","run","dev","--host","0.0.0.0"]` (`frontend/Dockerfile`).
- **Verdict:** 🔴 RED FLAG
- **Green flags of my practice:** `npm ci` (reproducible install), separate Dockerfile per service, `--no-cache-dir` for pip, `apt` lists cleaned.
- **Red flags of my practice:** The frontend ships the **Vite dev server** (no `vite build`, no static hosting) — not a production artifact; both run as **root** (no `USER`); no multi-stage build, so build tools and dev deps bloat the image; migrations run at container start (races with multiple replicas); no `HEALTHCHECK` in the image.
- **The good practice:** Multi-stage, non-root, build-then-serve:
  ```dockerfile
  # frontend
  FROM node:22-slim AS build
  WORKDIR /app
  COPY package*.json ./ && RUN npm ci
  COPY . . && RUN npm run build
  FROM nginx:alpine
  COPY --from=build /app/dist /usr/share/nginx/html
  ```
  ```dockerfile
  # backend
  RUN useradd -m appuser
  USER appuser
  ```
- **Green flags of the good practice:** Small production images; no dev server exposed; least privilege; migrations via a job, not app start.
- **Red flags of the good practice:** Multi-stage adds build complexity; serving via nginx changes the proxy topology.
- **Why it's the good practice:** Images are deployment artifacts; they should contain the production build and run with least privilege.
- **Why my practice is not good (or is fine):** Fine for local dev, but "dev server in a container" and "root" are the two classic things a reviewer flags.
- **Priority:** High

### [Docker] Compose topology and dev flags
- **My practice:** All four services use `network_mode: host` (`docker_compose.yml:14,38,50,63`); `backend.command` passes `--reload` (`:27`) and bind-mounts source (`:25-26`); frontend bind-mounts `./frontend:/app` (`:44-46`); the backend's DB healthcheck dependency is **commented out** (`:34-37`) while it `depends_on: nginx`, and nginx `depends_on: postgresql` — a confusing dependency order.
- **Verdict:** 🔴 RED FLAG
- **Green flags of my practice:** Healthchecks exist for Postgres and backend; volumes are named; `restart: always`; `env_file: .env`.
- **Red flags of my practice:** `network_mode: host` breaks Docker Desktop and removes port mapping/isolation; `--reload` and bind-mounts are dev-only in a "deploy" path; the commented-out `depends_on` means backend can start before the DB is ready; `backend → nginx` is backwards (nginx should depend on backend); hard-coded `container_name` blocks scaling.
- **The good practice:** Normal bridge network, real dependency order, prod commands:
  ```yaml
  services:
    backend:
      depends_on:
        postgresql: { condition: service_healthy }
      command: sh -c "alembic upgrade head && uvicorn main:socket_app --host 0.0.0.0 --port 8000"
    nginx:
      depends_on:
        backend: { condition: service_healthy }
  ```
- **Green flags of the good practice:** Portable across Docker Desktop/Linux; deterministic startup order; production command.
- **Red flags of the good practice:** Bridge networking needs explicit ports and hostnames (`postgresql:5432`, `backend:8000`).
- **Why it's the good practice:** Declare real dependencies and let the orchestrator enforce readiness; dev flags belong in an override file.
- **Why my practice is not good (or is fine):** Host networking + commented dependencies is the "it depends on my machine" configuration.
- **Priority:** High

### [Docker] nginx vs the `/api` client prefix
- **My practice:** The frontend client prefixes every API call with `/api` (`client.ts:18`), but `nginx/conf/default.conf:34` matches `^/(auth|posts|friends|chat|interview/sessions|docs|openapi.json|redoc|uploads)` — there is **no `/api` location**. It only works in dev because Vite rewrites `/api` (`vite.config.ts`).
- **Verdict:** 🔴 RED FLAG
- **Green flags of my practice:** nginx does TLS termination, WebSocket upgrade for `/sockets`, a rate-limit zone, and per-backend routing correctly.
- **Red flags of my practice:** Dev works and prod silently doesn't — `docker compose` serving the built frontend behind nginx would 404 every `/api/*` call; the mismatch is invisible until you stop using the Vite proxy.
- **The good practice:** Make the contract explicit in nginx:
  ```nginx
  location /api/ {
      limit_req zone=api_limit burst=20 nodelay;
      proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
      proxy_pass http://localhost:8000/;   # strip /api
  }
  ```
- **Green flags of the good practice:** One prefix works in dev and prod; proxies stay symmetric.
- **Red flags of the good practice:** Trailing-slash semantics on `proxy_pass` are easy to get wrong.
- **Why it's the good practice:** The deployment config must match the client's contract; relying on a dev-only rewrite is a latent outage.
- **Why my practice is not good (or is fine):** This is a genuine dev/prod divergence — the kind that passes QA and fails the demo.
- **Priority:** Medium

### [Docker] Dependency manifest
- **My practice:** `requirements.txt` pins every package exactly (good) but is a flat `pip freeze` dump including transitive deps, plus both `dotenv==0.9.9` and `python-dotenv==1.2.4` (the former is an unrelated/abandoned PyPI package, not FastAPI's loader!), and `setuptools==3.3`.
- **Verdict:** 🔴 RED FLAG
- **Green flags of my practice:** Exact pins make builds reproducible; the needed runtime deps are all present.
- **Red flags of my practice:** The `dotenv`/`python-dotenv` collision is a real hazard (import shadowing); `setuptools==3.3` is ancient and suspicious; a full freeze makes intentional vs transitive deps indistinguishable, and unused deps (`pypdf`, `netifaces`) ride along.
- **The good practice:** Curate direct deps; snapshot the rest with a lock:
  ```text
  # requirements.in (direct only)
  fastapi==0.162.1
  python-dotenv==1.2.4
  # generate: pip-compile requirements.in -> requirements.txt
  ```
- **Green flags of the good practice:** Clear intent; no accidental package collisions; upgrades are legible.
- **Red flags of the good practice:** Two-file workflow adds a step.
- **Why it's the good practice:** A manifest should declare what you actually depend on; transitive pins belong in a lockfile.
- **Why my practice is not good (or is fine):** Pinning is the right instinct, but `dotenv` alongside `python-dotenv` will bite (wrong module imported depending on path).
- **Priority:** Medium

### [Config] Makefile targets
- **My practice:** `.PHONY` declares `all front back db restart down clean fclean re` (`Makefile:24`) but `front` and `back` targets don't exist; `all:db` lacks a space; there is no `build`/`up` alias and `fclean` doesn't actually remove the DB volume (the comment says it should).
- **Verdict:** 🔴 RED FLAG
- **Green flags of my practice:** Core lifecycle targets exist and are readable; `.PHONY` is present.
- **Red flags of my practice:** Declaring non-existent phony targets is misleading; `fclean` not clearing the volume contradicts its own comment; a fresh run has no "build" step.
- **The good practice:** Make the targets match reality:
  ```makefile
  .PHONY: all up down clean fclean re
  all: up
  up: ; docker compose up -d --build
  fclean: down ; docker compose down -v --rmi all
  ```
- **Green flags of the good practice:** Predictable, self-documenting commands; `fclean` really cleans.
- **Red flags of the good practice:** Renaming targets can break muscle memory/README links.
- **Why it's the good practice:** A Makefile is an interface; stale targets are worse than missing ones.
- **Why my practice is not good (or is fine):** Low impact, but it's a 5-minute fix and it's the first file a reviewer runs.
- **Priority:** Low

---

## Summary table

| # | Area | Practice | Verdict | Priority |
|---|------|----------|:-------:|:--------:|
| 1 | Structure | Domain-module layout (backend) | 🟢 | Medium |
| 2 | Structure | Duplicated/dead frontend files | 🔴 | High |
| 3 | Structure | Naming consistency (user/USERS, typos) | 🔴 | Medium |
| 4 | Backend | Auth module is a god router | 🔴 | High |
| 5 | Backend | Dependency injection & DB sessions | 🟢 | Low |
| 6 | Backend | Async endpoints doing sync DB work | 🔴 | High |
| 7 | Backend | Error handling / swallowed exceptions | 🔴 | Medium |
| 8 | Backend | Pydantic validation & response models | 🟢 | Low |
| 9 | Backend | Config & env handling | 🔴 | Medium |
| 10 | Backend | Logging (`print`) | 🔴 | Low |
| 11 | Backend | Duplicated AI service setup | 🔴 | Low |
| 12 | Database | Typed models + constraints + indexes | 🟢 | Low |
| 13 | Database | `column_property` correlated subqueries | 🔴 | Medium |
| 14 | Database | N+1 in friends & chat lists | 🔴 | High |
| 15 | Database | Naive `utcnow`, tz-inconsistent columns | 🔴 | Medium |
| 16 | Database | Transaction/locking discipline (friends) | 🟢 | Low |
| 17 | Database | Migration chain | 🟢 | Low |
| 18 | Security | Password hashing & timing | 🟢 | Low |
| 19 | Security | JWT design & revocation | 🟢 | Low |
| 20 | Security | Rate-limiting coverage | 🔴 | Medium |
| 21 | Security | Secrets committed to repo | 🔴 | High |
| 22 | Security | File upload validation | 🟢 | Low |
| 23 | Security | Socket token in query string | 🔴 | Medium |
| 24 | Frontend | Typed API client layer | 🟢 | Medium |
| 25 | Frontend | TypeScript strict mode disabled | 🔴 | High |
| 26 | Frontend | `any` & boxed primitive types | 🔴 | Medium |
| 27 | Frontend | Global store via useSyncExternalStore | 🟢 | Low |
| 28 | Frontend | Fetch with AbortController + states | 🟢 | Medium |
| 29 | Frontend | Inconsistent error handling / console | 🔴 | High |
| 30 | Frontend | Oversized files & text-keyed i18n | 🔴 | Medium |
| 31 | Frontend | Inline hex vs design tokens | 🔴 | Low |
| 32 | Real-time | Connection authentication | 🟢 | Low |
| 33 | Real-time | In-memory presence dictionaries | 🔴 | Medium |
| 34 | Real-time | Disconnect cleanup | 🟢 | Low |
| 35 | Real-time | Client reconnect & auth recovery | 🟢 | Low |
| 36 | Real-time | Event naming consistency | 🔴 | Low |
| 37 | Quality | Dead / commented-out code | 🔴 | High |
| 38 | Quality | Noise comments & misspelled strings | 🔴 | Low |
| 39 | Quality | `db.query` vs `select` consistency | 🔴 | Low |
| 40 | Quality | Linting & formatting (backend) | 🔴 | Medium |
| 41 | Testing | Test scope, portability, correctness | 🔴 | High |
| 42 | Docker | Backend/frontend images (dev-in-prod, root) | 🔴 | High |
| 43 | Docker | Compose topology & dev flags | 🔴 | High |
| 44 | Docker | nginx vs `/api` prefix | 🔴 | Medium |
| 45 | Docker | Dependency manifest (`dotenv` collision) | 🔴 | Medium |
| 46 | Config | Makefile targets | 🔴 | Low |

**Totals:** 15 green (🟢), 31 red (🔴). Of the reds: 11 High, 11 Medium, 9 Low.

---

## Top 5 strongest practices

1. **Friends-module transaction & locking discipline** (`friends/service.py:36-73`) — `_mutation` context manager + `with_for_update()` + precise `IntegrityError` handling is production-grade and prevents the classic double-accept race. The best code in the repo.
2. **Authentication crypto done right** (`auth/functions.py:28-35`, `auth/tokens.py`, `auth/session.py`) — salted bcrypt, a dummy-hash timing defense, typed JWTs with required claims, and token-version revocation. Most student projects get at least one of these wrong.
3. **File-upload hardening** (`auth/router.py:432-477`) — extension whitelist + magic-byte check + streaming size cap + random filename + cleanup. Textbook.
4. **Socket reconnect + auth recovery** (`api/socket.ts:11-51`) — dynamic auth callback on reconnect, auth-vs-transport error separation, debounced refresh. This is where most realtime clients fail.
5. **Typed domain model + validation layer** (`posts/schemas.py`, `types/api.ts`, `search/schemas.py`) — Pydantic `Field`/validators with `from_attributes`, mirrored by typed TS interfaces. Clear contracts on both sides.

Honorable mention: **the shared cooldown clock** (`hooks/useInterviewCooldown.ts`) — one interval for all countdowns that stops when idle is a genuinely elegant piece of React.

---

## Top 10 red flags to fix first (in order)

1. **Secrets in the repo** (`auth` config + `nginx/ssl/`) — rotate Cloudflare token, Gmail app password, Google client secret; untrack keys; placehold `.env.example`. Security incident, not a style issue.
2. **The only test suite cannot pass** (`test_interview_failure.py` vs `failure_service.py:9,62`) — align `BASE_COOLDOWN_HOURS=24` and `timedelta(hours=…)`, then broaden coverage to auth/posts/chat.
3. **Async endpoints doing sync DB work** (`posts/router.py`, `chat/router.py`) — drop `async` from blocking routes so FastAPI uses the threadpool.
4. **Dev-in-prod containers** (`frontend/Dockerfile` runs Vite dev server, root user; compose uses `--reload`/host networking) — multi-stage build, non-root, prod command, real `depends_on`.
5. **Duplicate/dead frontend files** (two `PostCard`/`Avatar`, dead `*Page.tsx` twins, unused `TwoFactorSection`) — one component per concept, delete the rest.
6. **TypeScript strict mode off** — turn on `strict` (and `noUncheckedIndexedAccess`), fix the fallout.
7. **N+1 queries in friends/chat** (`friends/service.py:198-203`, `chat/router.py:42`) — batch with joins/aggregates; stop loading full message history for `last_message`.
8. **Silent error handling + console noise** (`console.error` without UI feedback, `print` in backend) — user-visible errors + a logging module.
9. **Secrets/tokens in URLs + missing rate limits** — drop the socket query-token fallback; rate-limit the LLM interview, posts, and chat endpoints.
10. **Dead/commented code and naming drift** — delete `friends/service.py:282-527`, tutorial blocks, `# pass`/`# why` comments; fix `creat_comm`/`chengge`/typos and `class user`/`USERS` casing.

---

## Scores (out of 10)

| Area | Score | One-line justification |
|------|:-----:|------------------------|
| 1. Structure & organization | **5** | Clean domain folders, but heavy duplication, dead files, and inconsistent naming. |
| 2. Backend | **5** | Good DI/validation/services; async misuse, giant auth router, `print` logging, broad `except`. |
| 3. Database | **6** | Strong constraints/indexes/transactions; N+1, per-row `column_property`, naive `utcnow`. |
| 4. Security | **5** | Excellent hashing/JWT/upload; committed secrets, unthrottled LLM endpoint, token-in-URL. |
| 5. Frontend | **5** | Good client/store/abort patterns; no strict mode, `any`, big files, silent errors, inline hex. |
| 6. Real-time | **6** | Correct per-event auth, cleanup, reconnect; single-worker global state, token fallback. |
| 7. Code quality | **4** | Lots of dead/commented code, typos, mixed query styles, no backend lint/format. |
| 8. Testing/Docker/config | **4** | One non-passing test; dev-server images, host networking, `/api` mismatch; good TLS. |

**Overall: 5 / 10.** The codebase shows real engineering maturity in specific, hard places (auth crypto, upload hardening, friendship transactions, socket reconnect, typed contracts) — those are the parts most teams get wrong. It is held back by process and hygiene: a stale/dead layer that wasn't cleaned up, a test suite that doesn't run green, containers that ship dev servers as root, and a handful of high-leverage consistency gaps. None of the top-10 red flags require new features or new architecture — they are cleanup and configuration fixes. Fixing them would realistically move this to a **7–7.5/10** without adding a single feature.

*Every fix above is a snippet with its `file:line`; nothing in the repository was modified except this review file.*