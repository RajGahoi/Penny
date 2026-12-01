# QA scorecard

Each row is green only when the evidence exists on `main`. This file is the honest snapshot, not
a target list. Update it with links to the run, not with a claim.

Last updated: 2026-11-29.

| # | Dimension | Target | Status | Evidence | Remaining work |
|---|---|---|---|---|---|
| 1 | Pyramid completeness | 7 layers, one command, owner and gate each | Green | `docs/testing.md`, `package.json`, this folder | Keep the owner column current |
| 2 | Coverage | 90/85 measured, diff coverage 90%, critical files 95% | Red | `npm run test:coverage`: 84.24 / 73.93 / 85.84 / 86.58 | browser scrapers, the Telegram bot, passkey and portfolio; component coverage; critical-file floors |
| 3 | Mutation | 80%+ on the critical set, no unexplained survivor | Partial | `stryker.conf.json`, `.github/workflows/mutation.yml` | Widen beyond 10 files, add the 80% threshold |
| 4 | E2E | 100% of P0 flows, 0 flaky, 0 serious/critical axe | Partial | `e2e/a11y.spec.ts`, existing specs | Auth, import, backup, lock, profiles, sync specs; P0 tags; flake tracker |
| 5 | Visual | 20 screens x 4 combinations, no unapproved diff | Red | none | Add `e2e/visual.spec.ts` with Linux-only baselines |
| 6 | Security | ASVS L2 mapped, DAST 0 High, full authz matrix, 0 fuzz crashes | Partial | `docs/qa/asvs-l2.md`, `tests/security/`, `tests/fuzz/` | ZAP workflows, per-IP login limit, keychain, rehash |
| 7 | Reliability | Restore drill, chaos, concurrency, soak, flake below 1% | Partial | `tests/resilience.test.ts`, `tests/restore-safety.test.ts`, `scripts/soak-test.mjs` | Nightly chaos and concurrency specs, flake report |
| 8 | Performance | Every p95 budget met, regression below 10% | Partial | `qa/perf-baseline.json`, `scripts/load-test.mjs`, `scripts/check-perf.mjs` | Record the first baseline on the reference machine |
| 9 | Contributor readiness | Docs, templates, CODEOWNERS, required checks, 10 good-first-test issues | Partial | `docs/testing.md`, `.github/`, `CODE_OF_CONDUCT.md` | Branch protection, merge queue, the 10 issues |
| 10 | Operations | One `qa:all`, artifacts, SBOM, provenance, release gate | Partial | `package.json`, `docs/qa/release.md` | Nightly/weekly workflows, SBOM, provenance, signed release |

## What is already real

- `npm run qa:all` runs typegen, typecheck, lint, formatting, knip, OpenAPI drift, the security
  gate and the full coverage suite.
- 351 test files and 3,128 tests pass, including the generated 528-case authorization matrix and
  41 fuzz properties.
- The route manifest makes a new route declare itself; the OpenAPI document and the authz matrix
  both read the same table.
- Component tests run in happy-dom with a deterministic next-intl and next/navigation double. Component coverage is measured separately and is still low (2.3% lines across all business components).
- The security suite covers CSRF, host rebinding, Access JWT, headers, injection, restore paths,
  AES-GCM tamper, audit redaction and rate limits.

## What is still missing for 10/10

1. **Coverage to 90/85.** The tail is `src/server/ai/*`, `src/server/jobs/*`, `src/server/bot/*`,
   `src/server/pensions/*`, `src/server/insights/accounts-forecast.ts` and `src/lib/api.ts`.
2. **E2E P0 flows.** The new a11y project exists; the flow specs (onboarding, auth, import, backup,
   lock, profiles, sync) still need to be written and tagged `@p0`.
3. **Visual baselines.** No screenshot suite yet.
4. **DAST.** ZAP baseline and API scan are not wired into a workflow.
5. **Mutation threshold.** Stryker covers 10 files and has no score gate.
6. **Reliability.** Nightly chaos, concurrency and a recorded soak baseline.
7. **Operations.** SBOM, provenance, signed tags and the release checklist are documented but not
   automated.








