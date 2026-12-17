# Testing the Public API by hand

The Public API has 5 routes under `/api/v1/posts`. Each request carries a personal API key in the
`X-API-Key` header. This guide walks through every route and every error case, in the browser or
with `curl`. Every response below was taken from the running stack.

| Route | Who can use it | Rate limit (per user) |
|---|---|---|
| `GET /api/v1/posts` | any valid key | 60 / minute |
| `GET /api/v1/posts/{id}` | any valid key | 60 / minute |
| `POST /api/v1/posts` | key of a user who **passed** the interview | 30 / minute |
| `PUT /api/v1/posts/{id}` | same, and only on **their own** posts | 30 / minute |
| `DELETE /api/v1/posts/{id}` | same, and only on **their own** posts | 30 / minute |

Rate limits count **per user**, not per key: two keys of the same user share one budget.

## Before you start

1. Start the stack with `make`. The app is at `https://localhost:8443`.
2. Have an account that passed the interview. After seeding, every seeded user has passed:
   `alice@test.com`, `bob@test.com`, and so on, with the `SEED_PASSWORD` you seeded with.
   ```bash
   docker compose exec -e SEED_PASSWORD='your-dev-password' backend python scripts/seed_all.py
   ```
3. For `curl`: the local certificate comes from `mkcert`. If `curl` says it can't verify the
   certificate, add `-k` to the commands (they already include it below).

## Option A: in the browser (Swagger)

1. Sign in as `alice@test.com`, open **Settings → API Keys**, create a key and copy it.
   It starts with `fdt_` and is shown **only once**.
2. Open <https://localhost:8443/docs> (or click **API Docs** on the same Settings card).
   Only the 5 Public API routes are listed.
3. Click **Authorize**, paste the key, click **Authorize**, then **Close**.
4. Open a route, click **Try it out**, fill in the fields, click **Execute**.
5. To check that a missing key is refused, click **Authorize → Logout** and run a route again:
   you get `401`.

Work through the [checklist](#checklist) at the end.

## Option B: with curl

### 1. Set up

```bash
BASE=https://localhost:8443
```

### 2. Get a key

The easiest way is the Settings page (Option A, step 1). Then:

```bash
KEY=fdt_paste_your_key_here
```

Or do it all from the terminal: sign in to get a session token, then create a key with it.

```bash
JWT=$(curl -sk $BASE/auth/login -H 'Content-Type: application/json' \
  -d '{"email":"alice@test.com","password":"your-dev-password"}' \
  | python3 -c 'import sys,json; print(json.load(sys.stdin)["access_token"])')

curl -sk $BASE/api-keys -H "Authorization: Bearer $JWT" \
  -H 'Content-Type: application/json' -d '{"name":"manual test","expires_in_days":30}'
```

```json
{"id":1,"name":"manual test","key_prefix":"fdt_Vqm4LH6i","api_key":"fdt_Vqm4LH6i…","expires_at":"2027-01-16T10:22:41Z","created_at":"2026-12-17T10:22:41Z"}
```

Copy `api_key` into `KEY`. A user can have at most **5** keys. If the account has 2FA turned on,
login answers `requires_2fa` instead; use an account without 2FA, or create the key in Settings.

### 3. List posts

```bash
curl -sk "$BASE/api/v1/posts?limit=2&offset=0" -H "X-API-Key: $KEY"
```

`200`, newest first:

```json
{"items":[{"id":36,"content":"Happy to review PM portfolios…","author_id":7,"created_at":"2026-12-17T05:52:20Z","edited_at":null}, …],"limit":2,"offset":0}
```

`limit` is 1–100 (default 20) and `offset` starts at 0. `?limit=500` gives `422`
("Input should be less than or equal to 100").

### 4. Create a post

```bash
curl -sk $BASE/api/v1/posts -H "X-API-Key: $KEY" \
  -H 'Content-Type: application/json' -d '{"content":"Hello from the Public API manual test"}'
```

`201`:

```json
{"id":37,"content":"Hello from the Public API manual test","author_id":1,"created_at":"2026-12-17T10:22:41Z","edited_at":null}
```

Remember the `id`: `POST_ID=37`. Content must be 10–5000 characters: `{"content":"hi"}` gives `422`.
The author's friends get a notification, as when posting from the website.

### 5. Read one post

```bash
curl -sk $BASE/api/v1/posts/$POST_ID -H "X-API-Key: $KEY"
```

`200` with the post. An id that doesn't exist (`999999`) gives `404 {"detail":"Post not found"}`;
id `0` gives `422`.

### 6. Edit your post

```bash
curl -sk -X PUT $BASE/api/v1/posts/$POST_ID -H "X-API-Key: $KEY" \
  -H 'Content-Type: application/json' -d '{"content":"Edited through the Public API"}'
```

`200`, and `edited_at` is now set:

```json
{"id":37,"content":"Edited through the Public API","author_id":1,"created_at":"2026-12-17T10:22:41Z","edited_at":"2026-12-17T10:22:41Z"}
```

### 7. Delete your post

```bash
curl -sk -i -X DELETE $BASE/api/v1/posts/$POST_ID -H "X-API-Key: $KEY"
```

`204 No Content`. Reading it again gives `404`.

### 8. Error cases

**No key or a wrong key:**

```bash
curl -sk $BASE/api/v1/posts                              # 401 {"detail":"Missing X-API-Key header"}
curl -sk $BASE/api/v1/posts -H 'X-API-Key: fdt_wrong'    # 401 {"detail":"Invalid or revoked API key"}
```

**Someone else's post.** Pick a post by another user from step 3 (any `author_id` that isn't yours):

```bash
curl -sk -X PUT $BASE/api/v1/posts/3 -H "X-API-Key: $KEY" \
  -H 'Content-Type: application/json' -d '{"content":"Trying to edit someone else"}'
# 403 {"detail":"You can only edit your own posts"}
curl -sk -X DELETE $BASE/api/v1/posts/3 -H "X-API-Key: $KEY"
# 403 {"detail":"You can only delete your own posts"}
```

**A user who hasn't passed the interview can read but not write.** Create a key for `bob` first
(keys can only be created while the interview is passed), then:

```bash
./change-interview-status.sh bob failed
curl -sk -o /dev/null -w '%{http_code}\n' "$BASE/api/v1/posts?limit=1" -H "X-API-Key: $BOB_KEY"   # 200
curl -sk $BASE/api/v1/posts -H "X-API-Key: $BOB_KEY" \
  -H 'Content-Type: application/json' -d '{"content":"Should be refused for bob"}'
# 403 {"detail":"Read-only mode: pass the verification interview to post or interact."}
./change-interview-status.sh bob passed    # put bob back
```

**Rate limit.** 60 reads a minute per user; the next one is refused:

```bash
for i in $(seq 1 61); do
  curl -sk -o /dev/null -w '%{http_code} ' "$BASE/api/v1/posts?limit=1" -H "X-API-Key: $KEY"
done; echo
# 200 200 … 200 429
curl -sk "$BASE/api/v1/posts?limit=1" -H "X-API-Key: $KEY"
# 429 {"error":"Rate limit exceeded: 60 per 1 minute"}
```

Wait a minute and it works again. To check that keys share the budget, create a second key for
the same user once the limit is reached: it gets `429` too. A key of another user still gets
`200`.

**Revoked key.** List your keys, revoke one, and try it:

```bash
curl -sk $BASE/api-keys -H "Authorization: Bearer $JWT"                         # find its "id"
curl -sk -i -X DELETE $BASE/api-keys/1 -H "Authorization: Bearer $JWT"         # 204
curl -sk $BASE/api/v1/posts -H "X-API-Key: $KEY"                               # 401 Invalid or revoked API key
```

Revoking from **Settings → API Keys** does the same.

## Checklist

| # | Try this | Expected |
|---|---|---|
| 1 | List posts with a valid key | `200`, `items` newest first |
| 2 | `limit=500` | `422` |
| 3 | Create a post (10+ characters) | `201`, returns the post |
| 4 | Create with `"hi"` | `422` |
| 5 | Read the new post | `200` |
| 6 | Read id `999999` | `404 Post not found` |
| 7 | Edit your post | `200`, `edited_at` set |
| 8 | Edit or delete another user's post | `403` |
| 9 | Delete your post, then read it | `204`, then `404` |
| 10 | No key / wrong key | `401` |
| 11 | Write as a user who failed the interview | `403 Read-only mode…` (reads still `200`) |
| 12 | 61 reads in one minute | the 61st is `429` |
| 13 | Use a revoked key | `401` |
| 14 | Open `/docs` | only the 5 `/api/v1` routes, with an **Authorize** button |

## Troubleshooting

- **`429` straight away:** your user already spent its budget this minute, maybe with another key.
  Wait a minute. The counters are kept in memory, so restarting the backend also resets them.
- **`401 Invalid or revoked API key` with a key you just created:** check you copied the whole key
  (it starts with `fdt_`), and that it hasn't expired or been revoked in Settings.
- **`403 Read-only mode…` on every write:** that account hasn't passed the interview.
  Run `./change-interview-status.sh <username> passed`.
- **`curl: (60) SSL certificate problem`:** add `-k`, or point `curl` at the mkcert CA with `--cacert`.
