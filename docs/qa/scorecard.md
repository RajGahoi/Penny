# QA scorecard

Each row is green only when the evidence exists on `main`. This file is the honest snapshot, not
a target list. Update it with the measured value and the run, not with a claim.

Last updated: 2026-12-02.

| #   | Dimension             | Target                                                                  | Status  | Evidence                                                                                                                                                                                                                                                                          | Remaining work                                                                                                                                                    |
| --- | --------------------- | ----------------------------------------------------------------------- | ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Pyramid completeness  | 7 layers, one command, owner and gate each                              | Green   | `docs/testing.md`, `docs/qa/test-matrix.md`, `package.json`                                                                                                                                                                                                                       | Keep the owner rows current                                                                                                                                       |
| 2   | Coverage              | 90/85 measured, diff coverage 90%, critical files 95%                   | Partial | `coverage/coverage-summary.json` after the 2026-12-02 pass: **90.03 lines / 87.47 statements / 88.75 functions / 77.02 branches**; blocking floors ratcheted to 87 statements / 77 branches / 88 functions / 90 lines, plus 100/77/100/100 for `src/lib/random-id.ts`; components **6.96 statements / 4.93 branches / 4.82 functions / 7.35 lines**, line floor 7; importer, orchestrator and OpenAI per-file floors ratcheted to measured. The line target is met; branches remain below 85. | browser scrapers, Telegram bot, `pip/facts`, `pip/briefing`, `lib/api.ts` branch arms                                                                                |
| 3   | Mutation              | 80%+ on the critical set, no unexplained survivor                       | Partial | Full run on 2026-12-03 over the ten configured files (22 min): **65.05** total / 67.27 covered, 0 errors, 1,342 killed/timeout, 653 survived, 63 no-coverage; gate `break: 64` (low 65, high 78). `money.ts` 88.6, `validate.ts` 79.8, `classify.ts` 77.3, `sync-schedule.ts` 77.0, `dedupe.ts` 71.7, `normalize.ts` 63.7. | Target 80% is still open; `merchant-normalize.ts` is 25.7 and the main tail                                                                                      |
| 4   | E2E                   | 100% of P0 flows, 0 flaky, 0 serious/critical axe                       | Partial | `e2e:p0` on 2026-12-02: 29 passed / 20 skipped (mobile duplicates), including the new LAN-HTTP transaction; `e2e:rest`: 66 passed / 265 skipped (nightly-only routes and the visual project); sync, backup, auth, lock, onboarding, imports, profiles and 12-route axe light/dark all green; `check:flake` 81 tests, 0 flaky. | One nightly repeat on `main`; the visual project must run in the pinned Linux image                                                                    |
| 5   | Visual                | 20 screens x 4 combinations, no unapproved diff                         | Green   | 80 Linux baselines committed under `e2e/visual.spec.ts-snapshots`; `npm run visual` **81/81 in `mcr.microsoft.com/playwright:v1.64.1-noble` with bundled Chromium** on 2026-12-02; fixed clock, seeded household, reduced motion, network settle, alert badge masked, update banner pinned. The CI job now selects bundled Chromium explicitly with `PENNY_E2E_CHANNEL=chromium` (D-03). | Review every changed image; regenerate only with `visual:update` in the same image                                                                        |
| 6   | Security              | ASVS L2 mapped, DAST 0 High, full authz matrix, 0 fuzz crashes          | Partial | `docs/qa/asvs-l2.md`, `tests/security/`, `tests/fuzz/`, `security-dynamic.yml`, `e2e/auth.spec.ts` member boundary; per-IP lockout and per-request nonce CSP landed with tests; `security:gate` green 2026-12-02; Code/Secret Scanning 0 open, Dependabot tar/minimatch cleared by `tar@8.0.5` and `minimatch@11.0.10` overrides (0 open after rescan); Trivy image 0 fixable HIGH/CRITICAL (139 unfixable accepted); ZAP baseline 0 FAIL/0 WARN and API safe 0 FAIL/0 WARN | keychain, SQLCipher; no external penetration test; active ZAP scan deferred                                                                     |
| 7   | Reliability           | Restore drill, chaos, concurrency, soak, flake below 1%                 | Green   | 2026-12-02: `qa:chaos` 4 files / 6 tests green; `restore:drill` 1,000 transactions, 103 migrations, 3s RTO; soak 600s / 44,094 requests / 0 errors / p95 124ms; `check:flake` 81 tests / 0 flaky                                                                                  | Repeat the soak and restore drill in nightly history                                                                                                              |
| 8   | Performance           | Every p95 budget met, regression below 10%                              | Partial | `qa:profile-home` and the perf gate exist. 2026-12-02 Linux container load (36k rows, 1 connection, 10s, native volume): **0 errors**, p95 home 4 / transactions 8 / budgets 4 / overview 25 / summary 26ms; `check:perf` **green** against the reference baseline. A Windows bind-mount run was discarded because Docker file sharing inflated SQLite latency. The load helper also had a real bug that turned a dead server's errors into `NaN`, now fixed (H-03). | Keep the native-volume/Linux configuration; re-run nightly with rows/connections/duration/seed recorded |
| 9   | Contributor readiness | Docs, templates, CODEOWNERS, required checks, 10 good-first-test issues | Partial | Live `main-protection` ruleset + classic protection: PR, 1 approval, CODEOWNERS, stale dismissal, linear history, signed commits, up-to-date 8 checks; `release-tags` ruleset; Actions selected/SHA-pinned; fork PR approval; `docs/qa/p0-flows.md`, flaky template, `CODEOWNERS` | Owner has a pull-request-only bypass until a second maintainer exists; `visual`/`dependency-review` become required after this PR and a fork trial; the 10 issues |
| 10  | Operations            | One `qa:all`, artifacts, SBOM, provenance, release gate                 | Partial | `package.json` at 1.1.2, `release.yml` gate and attestation, `docs/qa/release.md`; clean `npm ci`, `qa:all`, P0/rest E2E, chaos, soak, flake, restore, mutation and a 231-component CycloneDX SBOM green on 2026-12-02 | `check:perf`/visual need the Linux image; signed tag, checksums and provenance still to run on the tag                                                              |
| 11  | Static analysis (SonarQube) | Quality Gate green, 0 open findings, 0 hotspots to review        | Partial | `sonar-project.properties` targets version 1.1.2 and both lcov reports; `scripts/qa/sonar-{scan,issues,gate}.mjs`, `npm run sonar:*` and `.github/workflows/sonar.yml` added. No scan has run: the self-hosted server, token and pinned scanner image are release-owner actions. | Run the first scan, export `qa/reports/sonar/summary.md`, close every finding (or record a reviewed false positive) and make `sonar` a required check |

## Security exceptions

Every finding from every source is in `docs/qa/security-findings.md`, including npm audit, Trivy,
Dependabot, Code Scanning, Secret Scanning, ZAP and ASVS. ZAP baseline warnings are Medium, not
High. Each has an owner and an expiry in `security/zap/rules.tsv`; remove it or fix the finding by
the expiry.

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
- On 2026-12-02 this branch ran every Vitest project (`node node_modules/vitest/vitest.mjs run`):
  **439 files (438 passed, 1 skipped), 3,573 tests (3,572 passed, 1 skipped), 0 failed**. That
  includes `tests/random-id.test.ts`, `tests/components/sheet-import-card.test.tsx` and the
  LAN-HTTP idempotency case added here. The number should
  come from the CI artifact, not from a hand-maintained README claim (H-01); re-run `npm run qa:all`
  on the release commit before quoting it in release notes. The suite includes the generated
  authorization matrix, the fuzz properties, the chaos suite, the importer boundary/normalize
  branches and the orchestrator durable path.
- The route manifest makes a new route declare itself; the OpenAPI document and the authz matrix
  both read the same table.
- Component tests run in happy-dom with deterministic next-intl and next/navigation doubles. The
  risk-based round covers `transactions-table`, `dashboard`, `review-inbox`, `import-workbench`,
  `app-lock-card`, `backup-card` and `wipe-card`; the component floor is 6/4/4/6, ratcheted in
  `vitest.components-coverage.config.ts`.
- `e2e/routes.spec.ts` has a 12-route PR tier and a nightly tier that discovers every static page.
  `e2e/a11y.spec.ts` checks 12 routes in light and dark after a 200 and an H1.
- The P0 chain is desktop/mobile/a11y -> manual -> flows -> imports -> lock -> profiles -> backup
  -> visual -> auth; `e2e/manual-entry.spec.ts` passed **5/5 locally on 2026-12-02** (desktop,
  mobile viewport, idempotency, invalid input, edit).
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
   business components. The latest artifact is 88.98 lines / 75.81 branches, so lines and
   functions are close but branches and the component floor are still the gap.
2. **E2E evidence on `main`.** The full chain is green in CI (PR #151 and #150), and the P0 suite is
   green locally on Windows. The nightly three-repeat P0 job is now the flake guard; it needs a few
   runs of history before the zero-flake target can be called.
3. **Mutation score.** The 2026-12-02 run measured 65.16 with 0 errors and the gate is a 64
   ratchet, not the 80 target. `merchant-normalize.ts` is 25.23 and accounts for most survivors;
   it is the next target.
4. **Reliability evidence.** Chaos, restore, a 600s soak and a 0% flake report are green locally on
   2026-12-02; they still need a nightly history on `main`.
5. **Performance baseline.** `qa/perf-baseline.json` is the 2026-12-01 reference (36k rows,
   1 connection, 10s). On 2026-12-02 the same configuration in a Linux container with a native
   volume measured 4/8/4/25/26ms and `check:perf` was green; a Windows bind-mount run was discarded
   as an I/O artifact. Keep the native-volume Linux configuration in nightly.
6. **Linux-only gates.** `check:perf` and 81/81 visual baselines are green in the pinned Linux
   environment (Docker) with bundled Chromium. The Windows runs are not the reference; the release
   job repeats them.
7. **Repository settings.** `main-protection` and `release-tags` are live (2026-12-01), along with
   secret scanning, push protection, private vulnerability reporting, Dependabot security updates
   and squash-only auto-merge. Still open: remove the sole-maintainer bypass when a second
   maintainer exists; add `visual` after this PR lands; require `dependency-review` after a fork
   trial; use a protected `release` environment; implement the path-scoped second approval for
   sensitive files (rulesets can only set one count). Actions are now selected/SHA-pinned, and all
   external fork PR workflows need approval.
