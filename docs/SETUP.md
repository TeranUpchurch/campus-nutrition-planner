# Setup Guide

Everything you need to go from `git clone` to running the app.

## 1. Install prerequisites

| Tool    | Version used here | Check with       |
| ------- | ----------------- | ---------------- |
| Node.js | >= 24 (`.nvmrc`)  | `node --version` |
| npm     | >= 10             | `npm --version`  |
| Git     | 2.44.0            | `git --version`  |

Install a Node version manager once (pick one), then use the repo's pinned version:

```powershell
winget install Schniz.fnm        # fast, cross-platform
# or
winget install CoreyButler.NVMforWindows
```

You do **not** need MongoDB installed locally — the project uses MongoDB Atlas.

Public dining menus can run without a MongoDB connection. The API starts even if the database is unavailable and keeps retrying the connection (every 5 s at first, then up to every 60 s); `/api/health` reports `degraded` until Atlas connects. Guest browser-saved entries work independently of the database. Accounts, sign-in and device sync require MongoDB.

## 2. Clone and install

```bash
git clone <repo-url>
cd campus-nutrition-planner
nvm use        # or: fnm use — installs/switches to Node 24 from .nvmrc
npm install
```

> **Important:** this is an npm **workspaces** repo. `npm install` must be run from
> the repo root. It installs dependencies for `client/` and `server/` together and
> writes a single root `package-lock.json`. Do not run `npm install` inside
> `client/` or `server/`, and never commit a nested `package-lock.json`.

## 3. Create your local environment file

Your `server/.env` is git-ignored and never shared.

```powershell
Copy-Item server/.env.example server/.env
```

```bash
# macOS / Linux
cp server/.env.example server/.env
```

| Variable        | Purpose                                                                 |
| --------------- | ----------------------------------------------------------------------- |
| `NODE_ENV`      | `development` locally; `production` when deployed                       |
| `PORT`          | API port. Must match the proxy target in `client/vite.config.js` (5000) |
| `MONGO_URI`     | MongoDB Atlas connection string, including the database name            |
| `CLIENT_ORIGIN` | Origin allowed by CORS. `http://localhost:5173` in development          |
| `SYNC_ENABLED`  | `true` turns on device sync; anything else leaves it off                |

Optional: `ANTHROPIC_API_KEY` (blank keeps AI off), `AI_MODEL`, `AI_TIMEOUT_MS`,
`AI_DAILY_REQUEST_LIMIT`, `AI_LOG_MODEL`, `AI_LOG_DAILY_LIMIT`, `AI_LOG_TIMEOUT_MS`,
`PLAN_MENU_TIMEOUT_MS`, `PLAN_TOTAL_BUDGET_MS` and `TRUST_PROXY`. Defaults are in
`server/src/config/env.js`; what each does is in [Operations](OPERATIONS.md#environment-variables-render).

### MongoDB Atlas

1. Create a **free M0 cluster** at <https://cloud.mongodb.com>.
2. _Database Access_ → add a database user. Use a unique password with no
   characters that need URL-encoding (`@ : / ? # [ ] %`).
3. _Network Access_ → add your current public IP. Avoid `0.0.0.0/0`: it exposes
   the cluster to the whole internet.
4. _Clusters_ → **Connect** → **Drivers** → copy the `mongodb+srv://...` string.
5. Insert the database name before the `?`:

```
mongodb+srv://<user>:<password>@<cluster-host>/mern_web_app?retryWrites=true&w=majority&appName=<app>
```

If you omit the database name, MongoDB silently defaults to a database called
`test` — always set it explicitly.

## 4. Run the app

```bash
npm run dev
```

Expected output:

```
[server] Server is running on port 5000 [development]
[server] API base:       http://localhost:5000/api
[server] Allowed origin: http://localhost:5173
[server] MongoDB connected successfully (db: <database>)
[client] VITE v8.x  ready in XXX ms
[client] ➜  Local:   http://localhost:5173/
```

Without `MONGO_URI` the server says `MongoDB is not configured`; if Atlas cannot be
reached it logs `MongoDB is unavailable (…). Retrying in 5 s.` and keeps trying.

Open <http://localhost:5173>. The starter page should read
**"Service online"**, which proves that React can reach Express. Check `/api/health` separately to confirm MongoDB connectivity:

`React (5173)` → Vite proxy → `Express (/api/status on 5000)` → `mongoose` → `Atlas`

### Verifying the API directly

```powershell
Invoke-RestMethod http://localhost:5000/api/status
Invoke-RestMethod http://localhost:5000/api/health
Invoke-RestMethod http://localhost:5173/api/status   # through the Vite proxy
```

### End-to-end tests (no database or keys needed)

```powershell
npm run test:e2e                     # Chrome
$env:E2E_ALL_BROWSERS='1'; npx playwright test --project firefox --project webkit
```

The tests start their own API (`e2e/support/api-server.mjs`) on port 5175 (the app on 4175) with a throwaway MongoDB, which is deleted afterwards, and a local stand-in for the Anthropic API, so signed-in and AI-assisted pages are tested without Atlas, a key or any cost. School menu pages are built from a synthetic test menu and all other outside requests are refused. The first run downloads MongoDB once (about 780 MB) into `.cache/mongodb-binaries`. Install the Firefox and WebKit browsers once with `npx playwright install firefox webkit`.

## 5. Common problems

| Symptom                                                           | Cause / fix                                                                                             |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Database health is `degraded`                                     | Check `MONGO_URI` in `server/.env` and the Atlas connection. Public dining remains available.           |
| `Could not connect to any servers in your MongoDB Atlas cluster`  | Atlas Network Access doesn't include your IP, or bad credentials                                        |
| Port 5000 already in use                                          | Change `PORT` in `server/.env` **and** the proxy target in `client/vite.config.js` so they still match  |
| Port 5173 already in use                                          | Vite auto-increments to the next free port; the API doesn't care                                        |
| Client shows the red error message                                | API process isn't running                                                                               |
| `npm error engine Unsupported engine` / `Wanted: {"node":">=24"}` | Wrong Node version — run `nvm use` (or `fnm use`) from the repo root to switch to Node 24 from `.nvmrc` |
| `Cannot find module` after pulling changes                        | Run `npm install` from the repo root — a dependency was added                                           |
