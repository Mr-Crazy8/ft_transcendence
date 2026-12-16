# Console errors: causes and solutions

Project: ft_transcendence (Verity). Tested in Chrome on branch `fix/concurrency-i18n-console`.

**Status (15 December 2026):** errors 1, 2, 6 and 7 are **fixed and retested in Chrome**. Nothing is committed yet. Errors 3, 4 and 5 are kept on purpose.

## Results after the fixes

| Test | Before | After |
|---|---|---|
| 28 routes logged out, full loads | clean | clean |
| 25 normal routes logged in, full loads | clean | clean |
| Sidebar, 1 click every 250 ms | 29 x 429 | **0** |
| Sidebar, 1 click every 100 ms | not tested | **0** |
| Two accounts clicking every 250 ms together | not tested | **0** (465 requests) |
| Reload with a session ended elsewhere | 401 | **no error**, goes to `/login` |
| `/post/99999` | 4 x 404 | 2 x 404 |
| `/messages?conversation=99999` | 4 x 403, empty chat | 1 x 403, "Select a conversation" |
| Wrong password / existing account / wrong code | 401 / 409 / 400 | same, with a clear message |

Also checked: live messages, unread badges without changing page, chat recovery after a backend restart, posts with comments, login. Backend tests: 110 passed (4 new ones for `/auth/refresh`).

## Why it matters

- **Subject PDF:** "No warnings or errors about the Javascript code should appear in the browser console."
- **Correction sheet (stricter):** "There should be no errors or warnings visible in the browser console."

Our JavaScript logged no errors or warnings of its own. The red lines come from failed server requests: Chrome prints one for every response with status 400 or more, and JavaScript cannot hide it.

## Summary

| # | Action | Console line before | Risk | Status |
|---|---|---|---|---|
| 1 | Clicking through the sidebar very fast (4 clicks/s) | 429, 29 times | High | Fixed |
| 2 | Reloading with a session that was ended elsewhere | 401 on `/auth/refresh` | Medium | Fixed |
| 3 | Wrong password at login | 401 | Medium | Kept, correct answer |
| 4 | Registering an existing email or username | 409 | Medium | Kept, correct answer |
| 5 | Wrong current password, taken username, wrong reset code | 400 / 409 | Medium | Kept, correct answer |
| 6 | Deleted or fake post | 404, 4 times | Low | Reduced to 2 |
| 7 | Fake conversation ID in the URL | 403, 4 times | Low | Reduced to 1 |

A fake profile gives a single 404, so that page needs no change.

## 1. Fast clicking: 429

**Problem**

- nginx allows only 10 requests/s per IP, plus a burst of 20. Two accounts on one computer share this limit.
- `Sidebar.tsx` reloads both unread badges on every page change, because `pathname` is in the effect's dependencies.
- React `StrictMode` runs effects twice in dev mode, so most page requests are doubled.

No 429 appeared at one click every 0.6 seconds or slower.

**Solution A:** `nginx/conf/default.conf`

```nginx
limit_req_zone $binary_remote_addr zone=api_limit:5m rate=30r/s;   # line 1
limit_req zone=api_limit burst=100 nodelay;                        # lines 49, 58, 68
```

Then rebuild nginx:

```bash
docker compose up -d --build nginx
```

Login, register and the public API keep their own backend limits.

**Solution B:** `frontend/src/components/ui/Sidebar.tsx`

Sockets already update the badges, so remove `pathname` from the dependencies, along with the now unused `useLocation` line and import. The badges are also refreshed when the socket reconnects:

```ts
}, [signedIn, refreshUnreadMessages, refreshUnreadNotifications])
```

## 2. Session ended elsewhere: 401 on `/auth/refresh`

**Problem:** the browser still has the old cookie. The backend answers 401 but does not delete the cookie, so the error can come back on every reload.

**Solution:** in `refresh()` in `backend/app/modules/auth/router.py`, treat a dead session like a visitor, as the code already does when there is no cookie:

```python
def signed_out():
    delete_session(response)
    return {"authenticated": False, "access_token": None}
```

Replace each `raise HTTPException(status_code=401, ...)` in that function with `return signed_out()`. The frontend already handles this answer.

Do not `raise` after deleting the cookie: FastAPI would drop the deletion.

## 3, 4, 5. Wrong password, existing account, wrong code: 401 / 409 / 400

**Problem:** there is no bug. The server correctly refuses, and the user sees a clear message.

**Solution:** keep them. Returning 200 for a failed login would hide the line but make the API worse.

What to say if an evaluator asks:

> This is Chrome reporting a refused request, not a JavaScript error. Our code catches it and shows a message.

## 6. Deleted or fake post: 404, 4 times

**Problem:** `frontend/src/pages/PostDetailPage.tsx` requests the post and its comments together, so both fail. StrictMode doubles that to 4.

**Solution:** load the comments only if the post exists:

```ts
const load = async () => {
    const apiPost = await postApi.get(validPostId)
    if (cancelled) return
    const apiComments = await postApi.comments(validPostId)
    if (cancelled) return
    setPost(apiPostToPost(apiPost))
    setComments(buildTree(apiComments.map(apiCommentToFlat)))
    setFetchError(null)
    setFetchNotFound(false)
}
load()
    .catch(/* same as now */)
    .finally(/* same as now */)
```

Result: 2 errors instead of 4, or 1 in a production build.

## 7. Fake conversation ID: 403, 4 times

**Problem:** `frontend/src/pages/MessagesPage.tsx` loads the messages before knowing the conversation exists. StrictMode and the socket `connect` handler repeat the request. The error only goes to `devError`, so the user sees an empty chat.

**Solution:** wait until the conversation is known:

```ts
const isKnown = conversations.some((c) => c.id === selectedConversationId)

useEffect(() => {
    if (selectedConversationId === null || !isKnown) return
    // ... same code as now
}, [selectedConversationId, isKnown])
```

Then close the fake chat in the `.catch` of `ensureConversation` (import `ApiError` from `../api/client`):

```ts
.catch((err) => {
    if (err instanceof ApiError && (err.status === 403 || err.status === 404))
        setPickedConversation({ from: conversationId, id: null })
    devError('Could not load conversation:', err)
})
```

In `loadConversations`, the open conversation is also kept when it is not in the returned page, so a reconnect cannot clear an old open chat.

Result: one 403, and the page goes back to "Select a conversation".

## What can still be red

- Errors 3, 4 and 5 (correct refusals).
- One or two lines for a fake post, profile or conversation URL.
- While the backend restarts: "WebSocket connection failed ... 502". The app reconnects by itself.
- While the network is off: `ERR_INTERNET_DISCONNECTED`.

## Not tested

- Finishing a Google login
- Firefox and Safari
