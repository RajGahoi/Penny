# QA scorecard

Each row is green only when the evidence exists on `main`. This file is the honest snapshot, not
a target list. Update it with the measured value and the run, not with a claim.

Last updated: 2026-12-02.

| #   | Dimension             | Target                                                                  | Status  | Evidence                                                                                                                                                                                                                                                                          | Remaining work                                                                                                                                                    |
| --- | --------------------- | ----------------------------------------------------------------------- | ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Pyramid completeness  | 7 layers, one command, owner and gate each                              | Green   | `docs/testing.md`, `docs/qa/test-matrix.md`, `package.json`                                                                                                                                                                                                                       | Keep the owner rows current                                                                                                                                       |
| 2   | Coverage              | 90/85 measured, diff coverage 90%, critical files 95%                   | Partial | `npm run qa:all` (`test:coverage`): 85.89 / 75.60 / 87.21 / 88.37; components 6.36 / 4.54 / 4.45 / 6.72 (floor 6/4/4/6); importer, orchestrator and OpenAI per-file floors ratcheted to measured                                                                                  | browser scrapers, Telegram bot, jobs, `lib/api.ts`                                                                                                                |
| 3   | Mutation              | 80%+ on the critical set, no unexplained survivor                       | Partial | Clean full run on a snapshot whose mutated sources are identical to this branch: **65.11** total / 67.17 covered, 0 errors, 1,337 killed; gate ratcheted to `break: 64` (low 65, high 78). `normalize.ts` 63.20, `validate.ts` 77.12, `money.ts` 88.57.                           | Target 80% is still open; `merchant-normalize.ts` is 24.77 and the main tail                                                                                      |
| 4   | E2E                   | 100% of P0 flows, 0 flaky, 0 serious/critical axe                       | Partial | P0 inventory in `docs/qa/p0-flows.md`; `e2e:p0` 28/28 and `e2e:rest` 66/66 on the local build, after one first-run onboarding failure that did not reproduce; sync 5/5, backup 2/2, auth 1/1, lock 2/2; 12-route axe light/dark                                                   | one clean nightly repeat and flake-report history; the share-sheet race found by CI is fixed                                                                                             |
| 5   | Visual                | 20 screens x 4 combinations, no unapproved diff                         | Green   | 80 Linux baselines committed under `e2e/visual.spec.ts-snapshots`; `npm run visual` 81/81 in `mcr.microsoft.com/playwright:v1.64.1-noble` twice; fixed clock, seeded household, reduced motion, network settle, alert badge masked, update banner pinned                          | Regenerate with `npm run visual:update` only in the same image; review every changed image                                                                        |
| 6   | Security              | ASVS L2 mapped, DAST 0 High, full authz matrix, 0 fuzz crashes          | Partial | `docs/qa/asvs-l2.md`, `tests/security/`, `tests/fuzz/`, `security-dynamic.yml`, `e2e/auth.spec.ts` member boundary; per-IP lockout and per-request nonce CSP landed with tests                                                                                                     | keychain, SQLCipher; no external penetration test                                                                                                                 |
| 7   | Reliability           | Restore drill, chaos, concurrency, soak, flake below 1%                 | Partial | `tests/resilience.test.ts`, `tests/restore-safety.test.ts`, `tests/chaos/`, `scripts/qa/flake-report.mjs`, nightly P0 x3                                                                                                                                                          | chaos and flake evidence from the nightly job                                                                                                                     |
| 8   | Performance           | Every p95 budget met, regression below 10%                              | Partial | `qa:profile-home` and the perf gate exist. The Home cache is no longer invalidated by HTTP metrics (metrics use their own SQLite connection): 36k-row load measured `/api/home` p95 2ms at one connection and 29ms at ten, versus 699ms before the fix. | Run the nightly load at the one-connection baseline, then record the Linux p95 values on `main` |
| 9   | Contributor readiness | Docs, templates, CODEOWNERS, required checks, 10 good-first-test issues | Partial | Live `main-protection` ruleset + classic protection: PR, 1 approval, CODEOWNERS, stale dismissal, linear history, signed commits, up-to-date 8 checks; `release-tags` ruleset; Actions selected/SHA-pinned; fork PR approval; `docs/qa/p0-flows.md`, flaky template, `CODEOWNERS` | Owner has a pull-request-only bypass until a second maintainer exists; `visual`/`dependency-review` become required after this PR and a fork trial; the 10 issues |
| 10  | Operations            | One `qa:all`, artifacts, SBOM, provenance, release gate                 | Partial | `package.json`, `release.yml` gate and attestation, `docs/qa/release.md`                                                                                                                                                                                                          | signed-tag rule is a repository setting; verify provenance on a clean machine                                                                                     |

## Security exceptions

ZAP baseline warnings are Medium, not High. Each has an owner and an expiry in
`security/zap/rules.tsv`; remove it or fix the finding by the expiry.

| Rule | Reason | Owner | Expiry |
| --- | --- | --- | --- |
| 10044 | `/` and `/focus` send a short 307 to the real page; the body is not sensitive | Security owner | 2027-03-01 |
| 10049 | API and authenticated pages intentionally send `Cache-Control: no-store` | Security owner | 2027-03-01 |
| 10055 | React style attributes need `style-src 'unsafe-inline'`; a nonce does not cover them | Security owner | 2027-03-01 |
| 90004 | COEP is not enabled because Penny loads no cross-origin isolated resources | Security owner | 2027-03-01 |
| 2 | The OpenAPI document names `127.0.0.1:3000`, the disposable local scan target | Security owner | 2027-03-01 |
| 100001 | ZAP flags 401/403 and JSON error bodies as an unexpected content type; the API contract is JSON and those auth responses are expected | Security owner | 2027-03-01 |

## What is already real

- `npm run qa:all` runs typegen, typecheck, lint, formatting, knip, OpenAPI drift, the
  breaking-change helper, test focus, the security gate and the full coverage suite.
- 399 test files (398 pass, 1 skipped) and 3,359 tests pass, including the generated authorization
  matrix, the fuzz properties, the chaos suite, the importer boundary/normalize branches and the
  orchestrator durable path. `npm run qa:all` is green.
- The route manifest makes a new route declare itself; the OpenAPI document and the authz matrix
  both read the same table.
- Component tests run in happy-dom with deterministic next-intl and next/navigation doubles. The
  risk-based round covers `transactions-table`, `dashboard`, `review-inbox`, `import-workbench`,
  `app-lock-card`, `backup-card` and `wipe-card`; the component floor is 6/4/4/6, ratcheted in
  `vitest.components-coverage.config.ts`.
- `e2e/routes.spec.ts` has a 12-route PR tier and a nightly tier that discovers every static page.
  `e2e/a11y.spec.ts` checks 12 routes in light and dark after a 200 and an H1.
- The P0 chain is desktop/mobile/a11y -> flows -> imports -> lock -> profiles -> backup -> visual
  -> auth;
  each stateful spec resets household or seeds its own data. `docs/qa/p0-flows.md` names the owner
  and command for every journey.
- `e2e/visual.spec.ts` compares 20 routes x 4 combinations against 80 Linux baselines generated in
  the pinned Playwright image. It validates its route list against the page tree, fixes the clock,
  seeds one household, waits for network and fonts, reduces motion and masks the alert badge.
- `e2e/sync.spec.ts` drives an SSE stream through success, stage copy, provider error, interactive
  and manual 2FA and 409 without a real bank.
- `e2e/backup.spec.ts` downloads a real encrypted backup, deletes a row, restores it, and proves a
  wrong passphrase and a corrupt file leave the live database untouched. `e2e/auth.spec.ts` found
  and fixed a real bootstrap bug: `@base-ui/react` Buttons default to `type="button"`, so the
  access form never submitted until the submit type was explicit.
- The security suite covers CSRF, host rebinding, Access JWT, headers, injection, restore paths,
  AES-GCM tamper, audit redaction and rate limits. ZAP baseline and API scan are wired in
  `security-dynamic.yml`.
- `release.yml` refuses a tag that is not on `main`, runs `qa:all`, E2E, restore, security and the
  visual gate, then attests build provenance.

## What is still missing for 10/10

1. **Coverage to 90/85.** The tail is `src/server/ai/providers/openai.ts`, `cli-agent.ts`, jobs,
   `src/server/bot/*`, `src/server/pensions/*`, `accounts-forecast.ts`, `src/lib/api.ts` and the
   business components. The global numbers are still 85/75, not 90/85.
2. **E2E evidence on `main`.** The full chain is green in CI (PR #151 and #150), and the P0 suite is
   green locally on Windows. The nightly three-repeat P0 job is now the flake guard; it needs a few
   runs of history before the zero-flake target can be called.
3. **Mutation score.** The clean full snapshot measured 65.11 with 0 errors and the gate is now a
   64 ratchet, not the 80 target. `merchant-normalize.ts` is 24.77 and accounts for most survivors;
   it is the next target.
4. **Reliability evidence.** Chaos and the flake report are wired into the nightly job but have not
   produced a history yet.
5. **Performance baseline.** This PR adds the profiler and keeps the gate, but not the populated
   `qa/perf-baseline.json` or the home-query optimization; record the reference run on this branch
   before calling the budget green.
6. **Repository settings.** `main-protection` and `release-tags` are live (2026-12-01), along with
   secret scanning, push protection, private vulnerability reporting, Dependabot security updates
   and squash-only auto-merge. Still open: remove the sole-maintainer bypass when a second
   maintainer exists; add `visual` after this PR lands; require `dependency-review` after a fork
   trial; use a protected `release` environment; implement the path-scoped second approval for
   sensitive files (rulesets can only set one count). Actions are now selected/SHA-pinned, and all
   external fork PR workflows need approval.
