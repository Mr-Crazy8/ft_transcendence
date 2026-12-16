# Final review: ft_transcendence (Verity)

**Date:** 16 December 2026. **Branch:** `fix/concurrency-i18n-console`, including uncommitted changes.
**Compared against:** `en.subject.pdf` and the 42 correction sheet. No application code was changed for this review.

> Keep this file out of the commit: it lists the project's weak points.

## 1. Result

| | Modules | Points |
|---|---|---|
| Claimed in the README | 15 (5 major, 10 minor) | 20 |
| **Guaranteed** | **12 (4 major, 8 minor)** | **16** |
| Working, but an evaluator could challenge them | 3 (1 major, 2 minor) | 4 |
| Broken | 0 | 0 |

The project needs 14 points, so **it passes the module count even if all three challengeable modules are refused**. If everything is accepted, the 6 extra points give the maximum bonus of 5.

"Guaranteed" means I saw every requirement in the subject work on the running app. It can't cover what the evaluator decides, or whether the team can explain the module.

**The modules are not the main risk. These three things are:**

1. Real secrets appear in old Git commits (section 2.1).
2. The README doesn't say how AI was used, which the subject requires (section 2.2).
3. The latest fixes aren't committed, and only the Git repository is graded (section 2.3).

## 2. Fix before the evaluation

### 2.1 Secrets in the Git history: can fail the project

The correction sheet says credentials found in the repository, outside `.env`, "will result in immediate project failure".

**What I found, searching all branches:**

- Values from your current `.env` appear in past commits: `SESSION_SECRET`, `TOTP_ENCRYPTION_KEY`, `CLOUDFLARE_API_TOKEN`, `EMAIL_PASSWORD` and `GOOGLE_CLIENT_SECRET`.
- `.env` files and TLS private keys (`nginx/ssl/we.key`, `nginx/ssl/rootCA-key.pem`) were committed in the past.
- The **current** tracked files contain none of these secrets. `.env` is ignored and `.env.example` has only placeholders.

**Not confirmed:** whether those commits are part of `main`. To check one file:

```bash
git log origin/main --oneline -- nginx/ssl/we.key backend/.env auth/src/.env
```

**What to do:**

1. **Replace every secret listed above**, then update `.env`. This is the step that matters most: the old values become useless.
   - A new `TOTP_ENCRYPTION_KEY` makes existing 2FA secrets unreadable, so reset the database afterwards.
2. Decide as a team whether to also clean the history. That rewrites shared commits, so everyone must clone again.

### 2.2 README gaps

| Problem | Where | Severity |
|---|---|---|
| No description of **how AI was used**, for which tasks and which parts | Resources | **Required by the subject** |
| `TO_DO_LIST.md` is mentioned but doesn't exist | Project Management, anel-men's section | Medium |
| `User_Sessions` is missing, and "17 tables" should be 18 | Database Schema | Medium |
| `API_KEYS.expires_at` is missing | Database Schema | Low |
| `make fclean` is described as "Same as `clean`", but it now deletes the database | Commands table | Medium |
| `make cleans` removes unused Docker data for the **whole machine**, not just this project | Commands table | Medium |
| Ports 5432, 8000 and 5173 are listed as needed, but only 8443 is published | Prerequisites | Low |

All the other required sections are there: the italic first line, description, instructions, roles, project management, stack, schema, features, modules with points, and individual contributions.

### 2.3 Commit and test a fresh clone

- The race condition, API key, Makefile and script fixes are not committed.
- Don't commit the correction sheet (`Intra Projects ft_transcendence Edit.html`), `ayoub_error.md` or this file.
- `docs/` already contains `must-fix-issues.md`, `pass-critical-issues.md` and `unfinished-work.md`. An evaluator can read them, so check that they're still accurate or remove them.
- After merging, clone into an empty folder, add `.env` and run `make`. **I didn't test a fresh clone.** I did run all the migrations on an empty database, and they work.

## 3. Modules

### Guaranteed: 12 modules, 16 points

| Module | Pts | What I saw working |
|---|---|---|
| Real-time features (WebSockets) | 2 | Messages reached the other user in 29 to 87 ms. Typing, presence and notifications are live. A user who went offline got the missed message after reconnecting. |
| User interaction | 2 | Chat between two users, profiles, and friends: request, accept, list, cancel and remove. |
| Standard user management | 2 | Profile editing, avatar upload, default avatar, profile page, friends' online and offline status. Fake images and files over 5 MB are refused. |
| Public API | 2 | 5 endpoints (GET list, GET one, POST, PUT, DELETE). Missing, wrong and revoked keys get 401. The limit of 60 per minute returns 429. Docs at `/docs`. |
| Frontend framework | 1 | React 19, TypeScript, React Router. |
| Backend framework | 1 | FastAPI, organised by module. |
| ORM | 1 | SQLAlchemy 2 models with Alembic migrations, 26 foreign keys. |
| Notifications | 1 | Seen for create, edit and delete on posts and comments, and for likes, friends, messages, API keys, profile and 2FA changes. |
| Advanced search | 1 | Filters (type, expertise, date, has comments), sorting, pagination and suggestions. |
| 2FA | 1 | Setup with QR code, login, reused code refused, lockout after 5 failures, turning it off. |
| Multiple languages | 1 | English, French and Arabic. French and Arabic each have 913 entries, with none missing. No untranslated interface text found on 14 pages in Arabic. |
| Right-to-left | 1 | The whole layout is mirrored, and no page overflows on desktop or mobile. |

### Working, but could be challenged: 3 modules, 4 points

| Module | Pts | What works | Why it isn't guaranteed |
|---|---|---|---|
| LLM interface | 2 | A full interview with the real AI. Questions stream in 20 to 33 pieces, wrong answers fail, and the cooldown and rate limit work. | "Based on user input" is thin: the user only picks a field from 4 choices. It also depends on Cloudflare being available that day. I didn't test a provider failure live. |
| Google OAuth 2.0 | 1 | Google accepts the app and redirect address. Forged and cancelled logins are handled. | I couldn't finish a login without a real Google account. |
| Additional browsers | 1 | The same two-user scenario passed in Firefox 137 and WebKit 18.4. | WebKit is Safari's engine, not Safari itself. The subject asks for **all** features to be tested; 2FA, avatar upload and Google login weren't tested in these browsers. |

**To secure these 4 points:**

- **LLM:** run an interview shortly before the evaluation. Show the question streaming in, then the code in `ai_service.py` and `question_events()`.
- **OAuth:** complete one Google login yourself. If the Google app is in "Testing" mode, the account must be on its test user list.
- **Browsers:** install Firefox on the evaluation machine (it's missing on this one) and try 2FA, avatar upload and Google login there.

## 4. Correction sheet

| Item | Status | Notes |
|---|---|---|
| Team present, can explain their work | Team only | Can't be checked from the code. |
| README | **Incomplete** | See 2.2. |
| Git history | OK | All 4 members have commits. See the table below. |
| Frontend, backend, database | OK | |
| One-command deployment | OK | `make` starts all 4 services, and all become healthy. |
| Chrome console | OK | No errors or warnings on 14 pages, in 3 languages and 2 screen sizes. See the note below. |
| Privacy Policy and Terms | OK | Real content, linked from the footer and sidebar. |
| Responsive | OK | 1366 px and 390 px wide, no horizontal scrolling. |
| Styling solution | OK | Tailwind CSS 4. |
| Environment variables | **At risk** | Current files are clean, the history isn't. See 2.1. |
| Database design | OK | 18 tables with foreign keys. |
| Authentication security | OK | bcrypt, cost 12, salted. |
| Form validation | OK | Browser and server both validate. Tried empty fields, bad formats, SQL injection and XSS. I tried the browser side on the login form only. |
| HTTPS | OK | Only port 8443 is open, and plain HTTP gets a 400. |
| Code quality | OK | 122 tests pass and 9 are skipped. No type errors, 8 lint warnings. |
| Stability, several users | OK | No server crashes in the logs during the tests. |

**Console note:** Chrome prints a red line for every refused request, such as a wrong password (401). It isn't a JavaScript error, and our code shows a clear message.

**Commits per member** (merges excluded):

| Member | Git names | Commits |
|---|---|---|
| anel-men | Anas El mendili, Mr-Crazy8 | 101 |
| melkess | Elkess | 96 |
| abrami | alijr2018, Abdelali Rami | 94 |
| ayoakouh | ayoakouh, ¨ayoub¨ | 30 |

The evaluator may ask about the different names and ayoakouh's lower count. ayoakouh should be ready to demonstrate and explain the friends system and the AI interview.

## 5. Small issues

None of these should cost a module.

- **Fast reloading logs you out on screen:** more than 30 page reloads a minute from one IP address makes `/auth/refresh` return 429. Several browsers on one machine share this limit.
- **Old commented-out code:** for example in `auth/router.py`, `interview/ai_service.py` and `NotificationItem.tsx`. An evaluator may mention it under code quality.
- **Contrast:** white text on the purple buttons measures 4.46, just under the 4.5 recommendation. Lighthouse gives accessibility 96/100.
- **Avatar:** without a picture, Settings shows initials while the top bar shows the default image.

## 6. Demo plan

1. Run `make`, then `./seed_chat.sh` to create alice and bob.
2. Use two browsers side by side: friend request, accept, chat, typing, online status.
3. Create, edit and delete a post, and show the notifications arriving.
4. Register a new user and take the AI interview, showing the question stream in.
5. Turn on 2FA, log out, and log in with a code.
6. Switch to Arabic, then to a phone-sized window.
7. Create an API key and call `/api/v1/posts` from `/docs` or `curl`.
8. Search with filters and sorting.

Prepare for a **small live code change**: the subject says evaluators may ask for one.

## 7. How this was tested

- **Live API:** scripts covering login, friends, posts, the public API, search, 2FA, avatars, OAuth and the real AI.
- **Browsers:** a two-user scenario plus 84 page views in each of Chromium 136, Firefox 137 and WebKit 18.4. I also checked login, the feed and the Google redirect in Chrome 151 through the MCP server.
- **Backend tests, type check and lint:** run inside the containers.

**Not tested:** a fresh clone, a complete Google login, real Safari, and emails (password reset and account deletion codes).
