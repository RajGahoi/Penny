# OWASP ASVS Level 2 mapping

Scope: the local-first Penny server and the browser client it serves. TLS termination, hosting
and multi-tenancy are out of scope; the threat model is `docs/security.md`. Every line names the
automated test that proves it, or a manual check with an owner and a date. "Manual" is not a
synonym for "not done": it is a scenario the suite cannot drive on its own, such as a browser
passkey prompt.

Status: mapped. The gaps are listed at the end and tracked in `docs/qa/scorecard.md`.

| ASVS | Requirement | Evidence |
|---|---|---|
| V1.1 | Secure SDLC and threat model | `docs/security.md`, this file, `SECURITY.md` |
| V1.2 | Authentication architecture | `tests/security/authz.test.ts`, `tests/security/ratelimit.test.ts`, `tests/user-access.test.ts` |
| V1.5 | Input and output handling | `tests/api-contract.test.ts`, `tests/response-contract.test.ts`, `tests/fuzz/` |
| V1.14 | Configuration | `tests/security/headers.test.ts`, `tests/dependency-allowlist.test.ts` |
| V2.1 | Password length and strength | `src/server/lib/user-access.ts` minimum 12, `tests/user-access.test.ts` |
| V2.2 | Password storage | scrypt N=2^17 with per-user salt, and a legacy hash is rehashed on the next login; `src/server/lib/user-access.ts`, `tests/user-access.test.ts` |
| V2.5 | Credential recovery | No password recovery by design; recovery is a local admin action |
| V2.8 | Time-based OTP | Bank OTP is user-driven; `tests/otp-bridge.test.ts` |
| V3.1 | Session management | `tests/security/ratelimit.test.ts` (issue, revoke, per-username and per-IP lockout), `tests/access-route.test.ts` |
| V3.2 | Session binding | Cookie sessions are HttpOnly/SameSite in `src/app/api/access/route.ts`; proxy enforces membership |
| V3.3 | Logout and expiry | `endUserSession` plus `tests/user-access.test.ts`; 7-day expiry |
| V3.4 | Cookie-based session | `tests/proxy.test.ts`, `tests/security/csrf.test.ts` |
| V3.5 | Token-based session | Device tokens: `tests/device-token-scope.test.ts`, `tests/security/ratelimit.test.ts` |
| V4.1 | Access control design | `tests/fixtures/route-policy.ts`, `tests/route-manifest.test.ts` |
| V4.2 | Operation-level authorization | `tests/security/authz.test.ts` (every route, method, role) |
| V4.3 | Principle of least privilege | `allowedMemberRoute` in `src/server/lib/user-access.ts`; viewer/editor matrix |
| V5.1 | Input validation | Zod schemas plus `tests/fuzz/zod.test.ts` |
| V5.2 | Sanitization and output encoding | React escaping; CSV formula guard in `src/lib/csv.ts`, `tests/security/injection.test.ts` |
| V5.3 | Output encoding by context | JSON API plus React text nodes; no `dangerouslySetInnerHTML` in product components |
| V5.4 | Memory safety | Not applicable (TypeScript, no native parser written here) |
| V5.5 | Deserialization | The proxy caps declared API bodies; import readers count actual bytes (`readBoundedJson`/`readBoundedFormData`); `tests/fuzz/bounded-body.test.ts`, `tests/import-request.test.ts` |
| V6.1 | Cryptography | AES-256-GCM in `src/server/lib/encryption.ts`; `tests/security/crypto.test.ts` |
| V6.2 | Algorithms | AES-GCM, scrypt N=2^17, RS256 for Access JWTs |
| V6.3 | Random values | `crypto.randomBytes` on the server. Client ids use `src/lib/random-id.ts` (`randomUUID` -> `getRandomValues` -> a documented non-secret last resort); no `Math.random` in an authentication, token or cryptographic path |
| V6.4 | Key storage | Owner-only key file, `tests/security/crypto.test.ts`; OS keychain is a tracked gap |
| V7.1 | Error handling | `handle`/`errorResponse`; `tests/route-wrapper.test.ts`, `tests/response-contract.test.ts` |
| V7.2 | Error logging | `src/server/lib/log.ts`, `tests/security/redaction.test.ts`, `tests/log-event.test.ts` |
| V8.1 | Data protection | Encryption at rest for credentials; backups encrypted |
| V8.2 | Client-side storage | No secrets in localStorage; the privacy flag is a cookie |
| V8.3 | Sensitive data in requests | `tests/privacy.test.ts`, `tests/security/redaction.test.ts` |
| V9.1 | Communication security | Loopback by default; remote access behind Cloudflare Access, `tests/proxy-remote.test.ts` |
| V9.2 | Server communication | Open banking and Ollama URLs guarded, `tests/fuzz/url-guard.test.ts` |
| V10.1 | Code integrity | Signed release artifacts, SBOM, provenance (`docs/qa/release.md`) |
| V11.1 | Business logic | Money contract and idempotency, `tests/money-contract.test.ts`, `tests/idempotency.test.ts` |
| V11.2 | Anti-automation | Quick-add window and per-username/per-IP login lockout, `tests/security/ratelimit.test.ts` |
| V12.1 | File upload | MIME, size, zip-bomb and traversal checks, `tests/fuzz/xlsx.test.ts`, `tests/security/paths.test.ts` |
| V12.2 | File storage | `restorePathFor` confines restores, `tests/security/paths.test.ts` |
| V12.3 | File execution | Uploaded statements are parsed, never executed |
| V13.1 | API authenticity | Session, device token and Access JWT paths, `tests/security/remote-jwt.test.ts` |
| V13.2 | API schema | `docs/api/openapi.json`, `tests/openapi.test.ts` |
| V13.4 | GraphQL | Not used |
| V14.1 | Build pipeline | `.github/workflows/ci.yml`, `mutation.yml`, `codeql.yml` |
| V14.2 | Dependency management | `security/dependency-allowlist.json`, `tests/dependency-allowlist.test.ts` |
| V14.3 | Unintended information | `tests/response-contract.test.ts` refuses credential fields |
| V14.4 | HTTP security headers | Per-request nonce CSP from the proxy, `tests/security-headers.test.ts`, `tests/security/headers.test.ts`, `tests/proxy.test.ts` |
| V14.5 | HTTP methods | `tests/route-manifest.test.ts`, `tests/security/authz.test.ts` |

## WSTG playbook

Run before a release, and after any change to the proxy, auth, backup, import or remote access:

1. **INFO** fingerprinting: headers, server banner, error text.
2. **CONF** configuration: `.env`, data folder permissions, debug flags off.
3. **IDNT** identity: user enumeration, lockout, session fixation.
4. **ATHN** authentication: password policy, passkey counter, timing.
5. **ATHZ** authorization: the generated matrix plus manual IDOR with `x-workspace-id`.
6. **SESS** session: cookie flags behind a proxy, logout, expiry.
7. **INPV** injection: stored XSS in merchant/memo, SQL in search, CSV formula, log CRLF.
8. **ERRH** error handling: 500 text, stack traces, request ids.
9. **CRYP** cryptography: backup tamper, key rotation, JWT alg confusion.
10. **BUSL** business logic: negative amounts, duplicate imports, budget rollover.
11. **CLNT** client: CSP, clickjacking, postMessage, autocomplete on secrets.

Each finding gets a severity, a reproduction, a regression test and a re-test date.

## Known gaps

| Gap | Impact | Owner | Decision / expiry |
|---|---|---|---|
| OS keychain (DPAPI/Keychain/libsecret) instead of a key file | Disk read of the key file plus the DB decrypts secrets | crypto | Separate hardening epic; register 2027-06-01 |
| SQLCipher for the database | Transactions are plaintext in SQLite | crypto | Separate hardening epic; register 2027-06-01 |
| ZAP active scan in weekly job | Not yet automated | security | Open; register 2027-03-01 |
| External penetration test | No independent adversarial result | Maintainer | Open; register 2027-03-01 |
| Scraper process/container isolation | A compromised scraper shares the server process and can read the DB and key | security | Accepted for v1.1.1; separate epic 2027-06-01 |

The status, evidence and expiry for every row are kept in `docs/qa/security-findings.md`.
