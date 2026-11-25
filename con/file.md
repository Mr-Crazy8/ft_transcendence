# Useless files (after the main pull)

Repo has **38,002 tracked files**. 23 of the 71 frontend source files are actually
reachable from `main.tsx`. Everything below is either unreachable, empty, a
duplicate, or a local artifact. Nothing has been deleted — commands are for you.

---

## 1. THE BIG ONE — 37,846 tracked files of demo app

`backend/app/modules/chat/demo_chat/` — a whole teaching project (React client +
FastAPI server) committed inside the backend package.

| What | Tracked files |
|---|---|
| `demo_chat/demo_for_chat_app/` (incl. `client/node_modules`) | 37,846 |
| of which `node_modules` | 37,818 |
| of which `.pyc` | 5 |

It is never imported by the app (`modules/chat/*.py` is the real module). It only
bloats the repo and gets copied into the backend Docker image.

```bash
git rm -r --cached backend/app/modules/chat/demo_chat
rm -rf backend/app/modules/chat/demo_chat        # only if nobody still reads it
```

Then add to `.gitignore`: `node_modules/`, `__pycache__/`, `*.pyc`.

A `client/.env` is also tracked in there (harmless values, still wrong to commit).

---

## 2. Empty files (0 bytes) — 12

Delete them or fill them; empty files are pure noise.

```
backend/app/config.py
backend/app/modules/friends/__init__.py   models.py  router.py  schemas.py  service.py
backend/app/modules/interview/__init__.py models.py  router.py  schemas.py  service.py
backend/app/modules/posts/models.py       service.py
frontend/src/components/Reset_pass.tsx
```

`friends/` and `interview/` are not included in `main.py` and not imported
anywhere — the whole `friends/` and `interview/` directories can go if nobody
plans to start them this week. `posts/models.py` + `posts/service.py` are empty
because the `Post` model actually lives in `modules/posts/schemas.py`.

```bash
git rm backend/app/config.py \
       backend/app/modules/{friends,interview}/*.py \
       backend/app/modules/posts/models.py backend/app/modules/posts/service.py \
       frontend/src/components/Reset_pass.tsx
```

Keep `__init__.py` of `modules/` and `posts/` (needed for imports).

---

## 3. Frontend: 48 unreachable files (23 are reachable)

Reachability traced from `main.tsx` → `App.tsx` → pages. No `React.lazy`,
no dynamic imports, no `@/` alias, so this list is complete.

### Dead design system / UI kit (16)
```
frontend/src/components/ui/Avatar.tsx          Button.tsx        CategoryLabel.tsx
frontend/src/components/ui/CenteredStatus.tsx  IconButton.tsx    MetaRow.tsx
frontend/src/components/ui/PageContainer.tsx   PageTitle.tsx     ProgressBar.tsx
frontend/src/components/ui/SectionHeader.tsx   Sidebar.tsx       StatusPill.tsx
frontend/src/components/ui/Tabs.tsx            TopNavbar.tsx     TopicPill.tsx
frontend/src/components/ui/UnreadDot.tsx       VerifiedBadge.tsx
```
Note: the two `Sidebar` files (`components/sidebar.tsx` and
`components/ui/Sidebar.tsx`) are both dead — pages use `header`/`footer`.

### Dead chat + notification UI (9)
```
frontend/src/components/chat/ConversationItem.tsx       ConversationListPane.tsx
frontend/src/components/chat/MessageBubble.tsx          MessageComposer.tsx
frontend/src/components/NotificationItem.tsx            NotificationSection.tsx
frontend/src/api/chatApi.ts  api/client.ts  api/socket.ts
```
The chat *backend* is registered in `main.py`, but no page or route ever opens it.

### Dead "Nexus" layout (4)
```
frontend/src/components/layout/NexusHeader.tsx  NexusFooter.tsx  NexusShell.tsx  navLinks.ts
```

### Dead article components — duplicate of `components/posts/` (6)
```
frontend/src/components/post/ArticleBlocks.tsx  ArticleBody.tsx  ArticleHeader.tsx
frontend/src/components/post/AuthorBlock.tsx    PostActions.tsx  PostCard.tsx
```
`components/posts/` (PostCard, PostComp, PostsFeed, ProfilePosts) is the live
version. Two `PostCard.tsx` files in the tree is exactly the kind of thing that
wastes an hour later.

### Dead mock data + types + utils (10)
```
frontend/src/data/mockComments.ts  mockMessages.ts  mockNotifications.ts
frontend/src/data/mockPosts.ts     mockTopics.ts    mockVerification.ts
frontend/src/types/api.ts  types/posts.ts
frontend/src/utils/datetime.ts  utils/is-react-component.ts
```
(`types/api.ts` is only used by the dead `chatApi.ts`.)

```bash
git rm -r frontend/src/components/{post,chat,layout,ui} \
       frontend/src/data frontend/src/api \
       frontend/src/types \
       frontend/src/utils/datetime.ts frontend/src/utils/is-react-component.ts \
       frontend/src/components/sidebar.tsx frontend/src/components/NotificationItem.tsx \
       frontend/src/components/NotificationSection.tsx
```

**Reachable, keep:** `App.tsx`, `main.tsx`, `index.css`, pages/*
(except `Test.tsx`, see §6), `components/{header,footer,login,Signin,Register}.tsx`,
`components/posts/*`, `utils/{api,functions,posts}.ts`.

`frontend/src/App.css` is also dead — its only import in `App.tsx` is
commented out (23 bytes of nothing).

---

## 4. Duplicate / dead config

| File | Why it's useless |
|---|---|
| `tailwind.config.js` | **Tailwind v4** is loaded by `@tailwindcss/vite` + `@import "tailwindcss"` in `index.css`. v4 does not auto-read a config file (needs `@config`). Also imports `@tailwindcss/forms` and `@tailwindcss/container-queries`, which are **not installed** — loading it would crash. |
| `tailwind.config.ts` | Same: never loaded. A big theme map that does nothing. |
| `postcss.config.js` | Not used (Vite plugin path); its `autoprefixer` isn't in `package.json` either. |
| `.oxlintrc.json` | oxlint is not a dependency and no script runs it. You already have `eslint.config.js`. |
| `frontend/README.md` | Untouched Vite template readme. |
| `requirements.txt` | Stale 22-line subset. |
| `.gitattributes` | Mentions `graphify-out/graph.json`, which does not exist in this repo. |
| `requirements.txt` + `requirement.txt` | Two package lists; `requirement.txt` (43 lines) is the complete one. Keep one file named `requirements.txt` with the 43-line content. |

```bash
git rm frontend/tailwind.config.js frontend/tailwind.config.ts \
       frontend/postcss.config.js frontend/.oxlintrc.json \
       frontend/README.md .gitattributes requirements.txt
git mv requirement.txt requirements.txt   # then re-add requirements.txt to .gitignore if you regenerate it
```

---

## 5. Already deleted on disk, deletions not committed (24 files)

`git status` still shows these as ` D` — the commit after the pull does not
record the deletion, so they will come back:

12 `README_files/*.md`, `Database.md`, `HANDOFF.md`, `INTEGRATION_PLAN.md`,
`Learn.md`, `Readme.md`, `Socket.md`, `Struct.md`, `THE_REST_OF_THE_FRONT.md`,
`user_a.py`, `user_b.py`, `mint_cookies.py`, `frontend/src/utils/cx.ts`.

```bash
git add -A   # stages these deletions
```
(`mint_cookies.py` + `user_a.py`/`user_b.py` were socket-test helpers; the real
sockets are exercised by the chat module now.)

`en.subject.pdf` is the project subject — **keep**.

---

## 6. Two things this cleanup will break

1. **`frontend/src/App.tsx` imports `./pages/Test`**, and `Test.tsx` is listed in
   `.gitignore` (line `frontend/src/pages/Test.tsx`) so it is **not in git**.
   A fresh clone has no `Test.tsx` → `npm run build` fails with module-not-found.
   It works on your machine only. Remove the import + the `<Route path="/Test">`
   and drop `frontend/src/pages/Test.tsx`, or commit the file and remove the
   ignore rule.

2. **`backend/.env.example` contains live secrets** (`EMAIL_PASSWORD` = a Gmail
   app password, `GOOGLE_CLIENT_SECRET`, `SESSION_SECRET`). Replace with
   placeholders before this is pushed, and rotate the Gmail app password.

---

## 7. Not in git, on disk only (safe to delete, add to `.gitignore`)

```
frontend/node_modules/   126M
frontend/dist/           372K   build output
backend/venv/            112M
tests/                    84K   ad-hoc scripts (audit.sh, t.sh, te.sh, t.py, check.html); t.py has a hardcoded bcrypt password
.agents/  .freebuff/  skills-lock.json   agent tooling
con/                             this report
```

`.gitignore` currently misses `frontend/dist/`, `__pycache__/` (except
`backend/app/__pycache__`), `*.pyc`, and `node_modules/` at repo root level.
It also ignores `*.md` repo-wide — that hides any real docs later; scope it to
`con/*` instead.

---

## Summary

| Action | Files |
|---|---|
| Remove demo project | 37,846 |
| Remove empty files | 12 |
| Remove dead frontend | 48 |
| Remove dead config/dupes | 8 |
| Commit existing deletions | 24 |
| **Total cleanup** | **~37,938 tracked files removed** |

Do it in three commits: demo_chat + ignore rules, empty backend files, dead
frontend. Fix §6 first — the `Test.tsx` import breaks every fresh clone.
