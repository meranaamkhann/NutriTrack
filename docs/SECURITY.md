# Security notes

Findings come from running the system (real Postgres, real server) and reproducing each issue before fixing it. Current status: 92 backend and 36 frontend tests pass, `tsc` is clean on both sides.

## Fixed in the hardening release

| Severity | Finding | Fix |
|---|---|---|
| Medium | An old verification link could mark a *changed* email address as verified | Email changes are now pending until the new address's link is opened; outstanding links are invalidated on change; links are claimed atomically so each works once |
| Medium | Registering revealed whether an email was taken (409); reset/resend timing revealed it too | Register answers identically for new and existing emails (existing owners get a notice email); emails are sent in the background. A small residual difference (one extra DB insert) remains |
| Medium | Refresh rotation was select-then-update, so concurrent requests could all succeed, and a strict fix would have logged out multi-tab users | Rotation runs in one transaction with a row lock plus a 10 s grace window that only applies while the session still has a live token (so logout cannot be undone) |
| Medium | Duplicate AI accepts created duplicate logs | The request is claimed atomically inside the transaction; later accepts get 409 |
| Medium | Malformed JSON / oversized bodies / numeric overflow returned 500 | Mapped to 400 / 413 / 400; overflow is also checked before writing |
| Low | `PUT /logs/:id` accepted far-future (and pre-2000) times | Same bounds as create |
| Low | CSV export: cells starting `= + - @` ran as spreadsheet formulas | Neutralised with a leading `'` |
| Low | Export token in the URL ended up in logs | Sent as `X-Export-Token` header; `token` is redacted from logged URLs and query |
| Low | Admin self-delete crashed (audit-log FK) | Returns a clear 400; audit trail is preserved |
| Low | Database failure during auth was reported as 401, which makes clients drop good sessions | Only token problems are 401; DB errors are 500 |
| Low | App-wide rate limiter was effectively per-IP | Keys on the signed-in user when the token verifies |
| Low | Password reset left lockout and sibling reset links active | Reset clears lockout and invalidates other reset links |
| Low | `%` and `_` in food search acted as wildcards | Escaped |
| Info | Log request id did not match the `x-request-id` header | Same id; graceful-shutdown timeout and unhandled-rejection logging added |

## Launch-readiness review

| Severity | Finding | Status |
|---|---|---|
| High | Login and refresh wrote the live refresh-token cookie to the logs (pino-http logged response headers) | Response headers are no longer logged; `set-cookie` is also redacted; regression test |
| High | Refresh cookie was scoped to `/auth` but the browser reaches the API under `/api`, so it was never sent back | Path is configurable, default `/api/auth`; verified through nginx |
| High | A real `JWT_ACCESS_SECRET` was committed in `.env` (present in git history) | File removed from the deliverable. **Rotate the secret and purge history.** |
| Medium | React Query cache survived logout, so the next user could see the previous diary | Cache cleared on login, logout and session expiry |
| Medium | `NODE_ENV` defaulted to development, which returns one-time tokens in API responses | Defaults to production; production validates secret and SMTP at boot |
| Medium | Known-vulnerable Express, qs, proxy-addr, drizzle-orm, zod 3 | Updated, including `zod` 4. Production dependencies: 0 known vulnerabilities. Four moderate advisories remain in `drizzle-kit` (a development-only migration generator; the only offered fix is a downgrade to a 2023 release) |
| Low | Unique-violation detection broke under newer Drizzle (wrapped errors) | One shared helper |
| Low | Old password-reset links stayed valid after a newer request or a password change | Voided |
| Low | Admin verify returned 200 for a missing food and logged an audit entry | 404, change and audit entry in one transaction |
| Low | Under-13 / implausible dates of birth accepted outside setup | Enforced on every route |

### Added for launch

- Barcode lookups call one fixed host (Open Food Facts) with a timeout; only digits are accepted, the response is validated field by field, absurd values are refused, and the result is cached. Foods created this way are labelled as unverified in the app.
- Error tracking (optional) strips request bodies, cookies, headers, query strings and user data before sending.
- The service worker never stores anything from `/api`.
- The server refuses to start with invalid argon2 settings or, in production, with a placeholder secret or no SMTP.

## Controls that were already in place

Argon2id hashing; hashed opaque tokens; HttpOnly SameSite refresh cookie; per-account lockout (5 failures, 15 min) with the same response as a wrong password; ownership checks in the service layer; Zod validation that strips unknown fields; DB-level idempotency; append-only goal history and nutrition snapshots; admin audit log; helmet, CORS allow-list, rate limits (Redis-ready).

## Accepted trade-offs and open items

- **Revoked sessions keep working for up to 15 minutes** (the access-token lifetime); the UI says so.
- **Lockout can be used to lock one known user out** for 15 minutes. Limited by the per-IP login limiter.
- **No two-factor authentication.**
- **Sessions list stores IP addresses** (visible only to the owner).
- **Login works before email verification** (deliberate scope choice).
- **Weight-loss guidance:** targets are floored at 1,200 kcal and weight-loss targets are adults-only, but there is no BMI or underweight check.
- `TRUST_PROXY` (default 1) must equal the number of reverse proxies in front of the API, or `X-Forwarded-For` can be spoofed to dodge IP rate limits.
- Terms and Privacy text is a draft, not legal advice; get it reviewed. Weight and food data can be health data under some laws (e.g. GDPR); confirm your obligations for the regions you serve.
- The Anthropic integration and the Redis rate-limit store have not been exercised against the real services.
- No third-party penetration test; run `npm audit` before deploying.
