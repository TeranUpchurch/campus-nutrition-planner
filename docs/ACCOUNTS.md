# User accounts

Run `npm run dev`, then open `http://localhost:5173/signup` or choose **Sign in** in the planner header. Signup asks for a name, email, and a password of 12–128 characters. Successful signup signs the user in immediately. Signing in accepts the same email regardless of letter case; passwords are used exactly as entered.

## Storage and sessions

- The existing `MONGO_URI` in `server/.env` is all that is needed locally. No additional API key or signing secret is required. Never put it in the client environment or commit it.
- MongoDB `users` stores unique normalized emails and salted scrypt password hashes, with a stable user ID for future data ownership. `sessions` stores a SHA-256 hash of a random token and an expiry time. Password hashes are excluded from normal user queries and every account response.
- The browser receives an HttpOnly, SameSite=Lax cookie scoped to `/api`, expiring seven days after login. Login rotates the current browser session; logout revokes it in MongoDB. Sessions on other devices stay signed in. An account keeps at most 10 sessions: signing in on an eleventh device ends the oldest. A TTL index removes expired sessions; authorization also checks expiry immediately.
- Reload restores the account from `/api/auth/me`. Other tabs recheck on account changes and window focus. No session token is stored in localStorage. Database failures show an error instead of reporting a successful signup/login/logout.
- Public planner pages remain available without signing in. Every entry is saved in the browser first, under keys that include the user ID. While device sync is on (`SYNC_ENABLED`, on in production), a signed-in account's entries are also copied to MongoDB (`SyncRecord`, `SyncCounter`) so its other devices receive them; see [Device sync](SYNC_DESIGN.md). Guests' entries stay only in their browser, and are added to an account only if the student chooses to. Changing accounts remounts the planner to discard the previous account's in-memory state. These browser keys are convenience storage, not protection against someone with access to the same browser profile.
- Private routes use `createRequireAuth()` from `server/src/middleware/auth.js` and constrain every database query to `req.user.id`; never accept another user's ID as authority.

## API

| Method | Path                          | Body                                   | Success                                                                                                        |
| ------ | ----------------------------- | -------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| POST   | `/api/auth/signup`            | `{ "name", "email", "password" }`      | 201 `{ user: { id, name, email } }`, sets cookie                                                               |
| POST   | `/api/auth/login`             | `{ "email", "password" }`              | 200 `{ user: { id, name, email } }`, sets cookie                                                               |
| GET    | `/api/auth/me`                | —                                      | 200 `{ user: { id, name, email } }`, or 200 `{ user: null }` for guests/ended sessions (clears a stale cookie) |
| POST   | `/api/auth/logout`            | `{}`                                   | 204, clears cookie                                                                                             |
| POST   | `/api/auth/logout-everywhere` | `{}`                                   | 204: ends every session of the account, this one included; clears cookie                                       |
| POST   | `/api/auth/password`          | `{ "currentPassword", "newPassword" }` | 200 `{ user }`; ends the account's other sessions (this one stays)                                             |
| POST   | `/api/auth/delete-account`    | `{ "password" }`                       | 204: deletes the account, its sessions and its synced data; clears cookie                                      |

POST requests require `Content-Type: application/json` and `X-CNP-Request: 1`. Browser origins must match `CLIENT_ORIGIN`. The shared client API instance supplies the header and sends credentials. The last three need a session (401 otherwise); a wrong password is a 400 with a field message. Rate limits: 20 failed attempts per IP per 15 minutes on signup, login, password change and account deletion (successful ones do not count), 10 new accounts per IP per hour, 10 failed logins per account (email) per hour, whatever the IP, and 10 wrong passwords per session per hour across password change and account deletion. Authentication responses are not cached. No email verification or password recovery service is included yet.

## Verification

`npm run test:auth` exercises the HTTP routes with an isolated memory adapter, actual password hashing, and browser storage key isolation, without connecting to Atlas. The optional MongoDB test creates one uniquely named `@example.invalid` account, exercises registration/login/logout and expiry using the real adapter, then removes that exact test account and its sessions. Enable it when you have database access:

```bash
AUTH_MONGO_TEST=1 node --test server/tests/auth.test.js
```

```powershell
$env:AUTH_MONGO_TEST = '1'
node --test server/tests/auth.test.js
Remove-Item Env:AUTH_MONGO_TEST
```

## Deployment

Serve the client and `/api` through the same HTTPS origin. On Netlify, the Vite build copies `client/public/_redirects` into `client/dist`. The `/api/*` rewrite forwards requests to Render while keeping the session cookie on the Netlify site.

Set `NODE_ENV=production` (which enables Secure cookies), `CLIENT_ORIGIN` to the site's exact origin, and `MONGO_URI` in the server host's private environment. Allow the server's outgoing IPs in Atlas. `TRUST_PROXY` sets Express's trusted proxy hops (default 1 in production for Render, 0 otherwise); it must match the real number of proxies, or clients can fake their IP. Check the Render logs for `ERR_ERL_` warnings from express-rate-limit after deploying. The current rate limiter is process-local; use a shared rate-limit store if the backend runs multiple processes or instances.
