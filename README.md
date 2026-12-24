# LeetCode Digest

A personal revision tracker for LeetCode. Solve a problem once, save the trick, and review it on a spaced schedule.

## Features

- **Dashboard** - total solved, difficulty split, due today, streak, pattern coverage.
- **Questions** - search, filter by difficulty, pattern, confidence and sort; open a question for full details.
- **AI Digest** - optional Gemini digest with summary, core trick, approach steps, common mistakes, time/space complexity and pattern tags.
- **Patterns** - group questions by idea.
- **Cheat Sheet tab** - one-line core trick, pattern and complexity for every question, in one table.
- **Review schedule** - mark a review as Forgot, Okay or Solid. The next date is set automatically:
  - Forgot: 1 day
  - Okay: 3 days, then 7 days after 2 reviews
  - Solid: 7 days, then 14 days after 2 reviews, then 30 days after 4 reviews
- **Sync** - import recent accepted problems by LeetCode username, or import a public GitHub repo of solutions.
- **Chrome extension** - capture the open LeetCode problem with one click, or sync all solved questions in one click with the active browser session. No password needed.

## Tech stack

- Backend: Node.js, Express, MySQL (`mysql2`), JWT, bcrypt, Gemini API (optional)
- Frontend: React 18, React Router, Vite, lucide-react
- Extension: Chrome Manifest V3

## Requirements

- Node.js 18 or newer
- MySQL 8 (or MariaDB)
- Google Chrome (for the extension)
- Optional: Gemini API key for AI digests

## 1. Set up the backend

```bash
cd backend
npm install
cp .env.example .env
```

Edit `backend/.env`:

```env
PORT=5000
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_NAME=leetcode_digest
JWT_SECRET=replace_with_a_long_random_string
GEMINI_API_KEY=
```

Leave `GEMINI_API_KEY` empty to turn AI digests off. Everything else works without it.

Create the database and tables:

```bash
npm run schema
```

Load the demo user and sample questions:

```bash
npm run seed
```

Demo login: `demo@leetcode-digest.dev` / `demo1234`

Start the API server:

```bash
npm start
# or for development with reload:
npm run dev
```

Health check: `http://localhost:5000/api/health`

## 2. Set up the frontend

```bash
cd frontend
npm install
cp .env.example .env
```

`frontend/.env`:

```env
VITE_API_URL=http://localhost:5000/api
```

Start the dev server:

```bash
npm run dev
```

Open `http://localhost:5173`.

Production build:

```bash
npm run build
npm run preview
```

## 3. Install the Chrome extension

1. Open `chrome://extensions`.
2. Turn on **Developer mode**.
3. Click **Load unpacked** and select the `extension` folder.
4. Log in to the web app and open **Settings**.
5. Copy your **sync token**.
6. Open the extension popup, paste the token and the backend URL (`http://localhost:5000`), then click **Save connection**.

If you reload the extension, also reload any open LeetCode tab.

### Capture one problem

1. Open a problem page on `leetcode.com`.
2. Click the extension icon.
3. Click **Read from page** to fill title, number, difficulty, language and code.
4. Click **Save to digest**.

### Sync all solved questions (1 click)

1. Keep a `leetcode.com` tab open and logged in. The tab can be any LeetCode page.
2. Click the extension icon.
3. Click **Sync all solved questions**.

The extension runs a script in the active LeetCode tab. It fetches `https://leetcode.com/api/problems/all/` with the tab's login session (cookies), keeps every problem with `status === "ac"`, and collects the number, title, difficulty and URL. It also reads each problem's `topicTags` from LeetCode's GraphQL endpoint and sends them as `patterns`. It then sends questions to `POST /api/extension/bulk-sync` in batches of 50 and shows progress in the popup.

For each problem it also fetches the latest accepted submission from `https://leetcode.com/api/submissions/<slug>/` and saves its code and language. If a lookup fails, the question is still saved without code. Existing questions are matched on title and updated. New questions are added with source `extension` and a review date of tomorrow.

Notes:

- The sync does not store your LeetCode password or cookie.
- LeetCode's internal endpoints can change. If the sync fails, reload the LeetCode tab and try again.

## Project structure

```
backend/
  schema.sql           database schema
  run-schema.js        applies schema.sql
  seed.js              demo data
  server.js            Express entry point
  routes/              auth, questions, patterns, stats, digest, extension, sync
  services/            question logic, Gemini digest
  middleware/          JWT auth + X-Sync-Token auth
frontend/
  src/pages/           Dashboard, Questions, AddQuestion, QuestionDetail, Patterns, Settings, Login, Register
  src/components/      Layout, ReviewButtons
  src/                 api client, auth context, utils, styles
extension/
  manifest.json
  popup.html / popup.js
  content.js
```

## API overview

All routes are under `/api`.

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| POST | `/auth/register` | - | Create account |
| POST | `/auth/login` | - | Sign in |
| GET | `/auth/me` | JWT | Current user |
| PUT | `/auth/settings` | JWT | Save LeetCode username / GitHub repo / new token |
| GET | `/questions` | JWT | List with filters |
| POST | `/questions` | JWT | Create question (optional AI digest) |
| GET | `/questions/:id` | JWT | Question detail + revision logs |
| PUT | `/questions/:id` | JWT | Update question |
| DELETE | `/questions/:id` | JWT | Delete question |
| POST | `/questions/:id/review` | JWT | Save review + next date |
| POST | `/questions/:id/digest` | JWT | Generate/refresh AI digest |
| POST | `/questions/digest-missing` | JWT | Generate AI digests for up to 5-10 questions without a summary |
| GET | `/patterns` | JWT | Patterns with counts |
| GET | `/stats` | JWT | Dashboard stats |
| POST | `/digest/preview` | JWT | AI digest preview |
| POST | `/sync/leetcode` | JWT | Import recent accepted problems |
| POST | `/sync/github` | JWT | Import public GitHub solutions repo |
| POST | `/extension/capture` | X-Sync-Token | Save one problem from the extension |
| POST | `/extension/bulk-sync` | X-Sync-Token | Bulk upsert solved problems: `{ questions: [{ lc_number, title, difficulty, url, language, my_code }] }` |

## GitHub repo import format

Use a public repo with files like `0001-two-sum.cpp`, `0121-best-time-to-buy-and-sell-stock.py`, etc. Supported extensions: `cpp`, `cc`, `c`, `py`, `java`, `js`, `ts`, `go`, `rs`, `cs`, `rb`, `kt`, `swift`.

Optional: set `GITHUB_TOKEN` in `backend/.env` to raise GitHub API rate limits.

## Security notes

- Passwords are hashed with bcrypt.
- The sync token can write to your account. Keep it private and click **Regenerate** in Settings if it leaks.
- `.env` files are ignored by git.
