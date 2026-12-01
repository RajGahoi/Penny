# QA scorecard

Each row is green only when the evidence exists on `main`. This file is the honest snapshot, not
a target list. Update it with the measured value and the run, not with a claim.

Last updated: 2026-12-01.

| # | Dimension | Target | Status | Evidence | Remaining work |
|---|---|---|---|---|---|
| 1 | Pyramid completeness | 7 layers, one command, owner and gate each | Green | `docs/testing.md`, `docs/qa/test-matrix.md`, `package.json` | Keep the owner rows current |
| 2 | Coverage | 90/85 measured, diff coverage 90%, critical files 95% | Partial | `npm run test:coverage`: 85.43 / 75.09 / 86.89 / 87.92; components 5.71 / 3.80 / 3.96 / 6.00 | browser scrapers, Telegram bot, passkey and portfolio |
| 3 | Mutation | 80%+ on the critical set, no unexplained survivor | Partial | `npm run test:mutation` with `ignoreStatic`: 58.41 (61.86 covered); gate `break: 55` | raise the ratchet, add tests for `normalize.ts` and `merchant-normalize.ts` |
| 4 | E2E | 100% of P0 flows, 0 flaky, 0 serious/critical axe | Partial | `e2e/onboarding.spec.ts`, `import-text.spec.ts`, `routes.spec.ts`, `a11y.spec.ts` (12 routes light/dark) | auth, backup, lock and sync P0 specs; flake tracker |
| 5 | Visual | 20 screens x 4 combinations, no unapproved diff | Red | none | Add `e2e/visual.spec.ts` with Linux-only baselines |
| 6 | Security | ASVS L2 mapped, DAST 0 High, full authz matrix, 0 fuzz crashes | Partial | `docs/qa/asvs-l2.md`, `tests/security/`, `tests/fuzz/`, `security-dynamic.yml` | per-IP login limit, keychain, rehash; no external penetration test |
| 7 | Reliability | Restore drill, chaos, concurrency, soak, flake below 1% | Partial | `tests/resilience.test.ts`, `tests/restore-safety.test.ts`, nightly soak | nightly chaos and concurrency specs, flake report |
| 8 | Performance | Every p95 budget met, regression below 10% | Partial | `qa/perf-baseline.json`, `qa-nightly: load-and-soak`, `check:perf` | record the first baseline on the reference machine; a local 36k run measured `/api/home` p95 539ms against the 500ms budget |
| 9 | Contributor readiness | Docs, templates, CODEOWNERS, required checks, 10 good-first-test issues | Partial | `docs/testing.md`, `.github/`, `CODEOWNERS`, `dependency-review.yml` | branch protection is a repository setting; the 10 issues |
| 10 | Operations | One `qa:all`, artifacts, SBOM, provenance, release gate | Partial | `package.json`, `release.yml` gate and attestation, `docs/qa/release.md` | signed-tag rule is a repository setting; verify provenance on a clean machine |

## What is already real

- `npm run qa:all` runs typegen, typecheck, lint, formatting, knip, OpenAPI drift, the
  breaking-change helper, test focus, the security gate and the full coverage suite.
- 385 test files and 3,298 tests pass, including the generated authorization matrix and the fuzz
  properties.
- The route manifest makes a new route declare itself; the OpenAPI document and the authz matrix
  both read the same table.
- Component tests run in happy-dom with deterministic next-intl and next/navigation doubles. The
  risk-based round covers `transactions-table`, `dashboard`, `review-inbox` and `import-workbench`;
  the component floor is 5/3/3/5, ratcheted in `vitest.components-coverage.config.ts`.
- `e2e/routes.spec.ts` has a 12-route PR tier and a nightly tier that discovers every static page.
  `e2e/a11y.spec.ts` checks 12 routes in light and dark after a 200 and an H1.
- The security suite covers CSRF, host rebinding, Access JWT, headers, injection, restore paths,
  AES-GCM tamper, audit redaction and rate limits. ZAP baseline and API scan are wired in
  `security-dynamic.yml`.
- `release.yml` refuses a tag that is not on `main`, runs `qa:all`, E2E, restore and security, then
  attests build provenance.

## What is still missing for 10/10

1. **Coverage to 90/85.** The tail is `src/server/ai/*`, `src/server/jobs/*`, `src/server/bot/*`,
   `src/server/pensions/*`, `src/server/insights/accounts-forecast.ts`, `src/lib/api.ts` and the
   business components.
2. **E2E P0 flows.** Onboarding and text import are tagged `@p0`; auth, backup, lock and sync still
   need focused specs.
3. **Visual baselines.** No screenshot suite yet.
4. **Mutation score.** The gate is a 55 ratchet around the measured 58.41, not the 80 target.
5. **Performance baseline.** The nightly job seeds and measures, but the first stable reference run
   has not been copied into `qa/perf-baseline.json`; a local run exceeded the 500ms budget.
6. **Reliability.** Nightly chaos and concurrency and the flake report are still missing.
7. **Repository settings.** Auto-merge, tag rules, merge queue (off in phase 1) and the quarterly
   settings review live in `docs/qa/github-settings.md` and must be checked in GitHub.
