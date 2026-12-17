# Security operations

How to read the server's security logs and what to do in an incident. Background: AGENT_NOTES issues 31-73; plan tasks S1-S23.

## What is logged

Every API response carries an `X-Request-Id` header. A well-formed id from Netlify (or else Render) is reused, so one id can be followed across Netlify, Render and the browser's network tab. An id sent by the client is ignored.

The server writes one JSON line (stdout, visible in the Render log stream) for each response with status **401, 403, 413, 429 or 5xx**:

```json
{
  "event": "http",
  "level": "warn",
  "status": 429,
  "method": "POST",
  "path": "/api/auth/login",
  "requestId": "4f0c…",
  "client": "9b1e04c2d7aa",
  "count": 17
}
```

- `client` is a salted hash of the client IP. It matches across lines within one server run but cannot be turned back into an IP, and it changes when the server restarts.
- `count` is how many responses with that status the server has sent since it started.
- **Never logged:** emails, names, passwords, request bodies, query strings, cookies, IP addresses, nutrition or schedule data, and AI prompts or replies.
- Unexpected errors (including failed plans and AI estimates) log `event: "unhandled-error"` with the request id, error name, code and stack frames, but **not the error message**: database errors can quote stored values. A failed AI estimate logs only its reason code (`AI_…`) or the error name.

Successful requests are not logged.

## Reading the logs (Render dashboard, Logs)

| Search for                                      | What it means                                                                                      |
| ----------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `"status":429` on `/api/auth/login`, many lines | Password guessing, or many students behind one network (check `client`).                           |
| `"status":403`                                  | Writes refused by the CSRF/origin guard. A burst means a misconfigured `CLIENT_ORIGIN` or a probe. |
| `"status":503` on `/api/auth/*`                 | Password hashing queue full (S15) or the database unavailable.                                     |
| `"event":"unhandled-error"`                     | A bug. Find the matching `requestId` in the browser's network tab.                                 |

## Incident checklist

Work top to bottom and write down what you did and when.

1. **Contain.**
   - AI cost or abuse: set both `AI_DAILY_REQUEST_LIMIT=0` (AI meal plans; the planner falls back to the menu-based plan) and `AI_LOG_DAILY_LIMIT=0` (AI food estimates) on Render, or remove `ANTHROPIC_API_KEY` to stop both at once.
   - Sync abuse or a sync bug: set `SYNC_ENABLED` to anything but `true`. Entries stay in students' browsers; the server copy stays in the database.
   - API overload: suspend the Render service (the site then shows its offline messages). The public rate limits are set in code (`server/src/middleware/publicRateLimit.js` and `authRoutes.js`), so lowering them needs a deploy.
2. **Rotate secrets** that may be exposed:
   - `ANTHROPIC_API_KEY`: create a new key in the Claude Console, update Render, then delete the old key.
   - `MONGO_URI`: change the database user's password in MongoDB Atlas, then update Render.
3. **End every session:** delete all documents in the `sessions` collection. Everyone has to sign in again; accounts and passwords are unaffected.
4. **Check scope:** search the logs by `client` and `requestId`. In Atlas, check recent sign-ups and database access logs.
5. **Tell affected students** if account data may have been read. Accounts hold a name, an email and a password hash. With sync on (since 2026-12-16), the database also holds each signed-in student's synced entries (`SyncRecord`: profile, schedule, food, exercise, water, notes, weight, up to 90 days of dated history).
6. **Fix and follow up:** add a regression test (`server/tests/`), record the incident in `AGENT_NOTES.md`, and review this checklist.

## Repository safeguards (plan task S20)

- **Secret scan:** the CI job "Secret scan" runs the gitleaks CLI over every commit, with matches redacted from the log. If it fails, treat the key as leaked even though the log hides it: rotate it first (step 2 of the incident checklist), then remove it from the code. Deleting the commit is not enough, because forks and caches keep it. A false positive (for example a fake URL in a test) goes in `.gitleaksignore` by its fingerprint, with a comment.
- **Pinned actions:** workflow steps use full commit SHAs, so a moved tag cannot change what runs. Dependabot updates them.
- **Code owners:** `.github/CODEOWNERS` makes the owner the reviewer for everything, and names the security-sensitive paths separately.

## Owner actions still open

- Publish `/.well-known/security.txt` with a contact address of your choice (plan task S18). It needs a real contact, so it was not created automatically.
- Turn on Dependabot alerts and security updates in the GitHub repository settings (Settings, Code security).
- Turn on two-factor authentication for GitHub, Render, Netlify, MongoDB Atlas and the Claude Console (plan task S20).
