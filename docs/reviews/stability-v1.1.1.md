# Stability release ledger - v1.1.1

Target: `v1.1.1`, a stability and security-hardening release. No new features, no new banks, no new
screens while this ledger is open.

Branch: `stability/v1.1.1`, started 2026-12-02 from `cc09d7c4` (`Release v1.1.0: always-on
Tailscale remote access`). Working tree also contained the in-progress issue-template and
`docs/qa/github-settings.md` edits that were already present before the branch was cut.

## Baseline run

| Field        | Value                                                                                   |
| ------------ | --------------------------------------------------------------------------------------- |
| Commit       | `cc09d7c4` + two concurrent docs commits (`4084667c`, `64e4a0c9`) + the uncommitted stability work |
| OS           | Windows 10.0.26300                                                                      |
| Node / npm   | v24.21.0 / 11.19.0                                                                      |
| Version      | `package.json` and `package-lock.json` at 1.1.1                                         |
| `qa:all`     | **Green** 2026-12-02: typegen, typecheck, lint, format, encoding, knip, OpenAPI, test focus, security gate, coverage, component coverage |
| `e2e:p0`     | **Green** 2026-12-02: 29 passed / 20 skipped (mobile duplicates), including `lan-http`  |
| `e2e:rest`   | **Green**: 66 passed / 265 skipped (nightly-only routes and visual); a11y light/dark green |
| `visual`     | **Green** in `mcr.microsoft.com/playwright:v1.64.1-noble` with bundled Chromium: 81/81; no baseline churn (Chromium matched the committed Linux images) |
| `qa:chaos`   | **Green**: 4 files, 6 tests                                                             |
| `restore:drill` | **Green**: 1,000 transactions, 103 migrations, 3s RTO                               |
| `test:mutation` | **Green**: 65.16 total / 67.22 covered, 0 errors, 1,333 killed; gate 64          |
| Coverage     | **Green**: 88.99 lines / 86.49 statements / 88.07 functions / 75.82 branches; floors ratcheted to 88/86/88/75; components 6.96/4.93/4.82/7.35, line floor 7 |
| Load         | **Green**: Linux container, native volume, 36k rows, 1 connection, 10s, 0 errors; p95 home 4 / transactions 8 / budgets 4 / overview 25 / summary 26 ms |
| `check:perf` | **Green** against the reference baseline in the same 10s Linux run                     |
| Soak         | **Green**: 600s, 44,094 requests, 0 errors, p95 124ms, p99 134ms                        |
| Flake        | **Green**: `check:flake` 81 tests, 0 flaky, 0.00% (budget 1%)                           |
| Chromium     | Bundled Chromium in the pinned Playwright image; `PENNY_E2E_CHANNEL=chromium` in CI     |
| Image scan   | Trivy `--ignore-unfixed`: 0 HIGH/CRITICAL; full 139/4 unfixable accepted                |
| DAST         | ZAP baseline 0 FAIL/0 WARN/67 PASS; OpenAPI safe scan 0 FAIL/0 WARN/120 PASS            |
| GitHub alerts | Code Scanning 0, Secret Scanning 0; Dependabot 18 development-scope `tar`/`minimatch` alerts, cleared post-release by the `tar@8.0.5` and `minimatch@11.0.10` overrides |
| Clean install | `npm ci --ignore-scripts` installed 1,446 packages from the lockfile; `qa:all` green after it |
| SBOM         | `npm sbom --omit=dev --sbom-format=cyclonedx`: CycloneDX 1.5, 231 components; saved at `qa/reports/sbom.cdx.json` (ignored) |
| Focused run  | `tests/random-id.test.ts`, `tests/api-client.test.ts`: 207 passed                       |
| Full Vitest  | 439 files (438 passed, 1 skipped), 3,573 tests (3,572 passed, 1 skipped), 0 failed       |
| Typecheck    | `tsc --noEmit` clean                                                                    |
| Lint/format  | Changed files pass ESLint (`--max-warnings 0`) and Prettier                              |
| E2E LAN spec | **Green**: `e2e/lan-http.spec.ts` passed with `crypto.randomUUID` removed                |

The perf comparison used the baseline's exact configuration (36k rows, 1 connection, 10s) inside
a Linux container with a native volume. A Windows bind-mount run was discarded: Docker file sharing
inflated SQLite latency. The test matrix records the configuration instead of a bare number.

## Bug ledger

Format: `ID | Severity | Component | Owner | Affected versions | Repro | Data/money/access impact | Root cause | Fix commit | Regression test | Release note | Status`.
`Fix commit` names the file on `stability/v1.1.1` until the branch is committed; replace it with the
merge SHA in the PR.

| ID   | Severity | Component | Owner | Affected versions | Repro | Data/money/access impact | Root cause | Fix commit | Regression test | Release note | Status |
| ---- | -------- | --------- | ----- | ----------------- | ----- | ------ | ---------- | --- | --------------- | ------------ | ------ |
| C-01 | P0 | `src/lib/api.ts`, Pip, import, transactions, accounts, planning | Web/UI owner | 1.1.0 | Phone opens `http://<lan-ip>:41234`; any mutation throws before `fetch` because `crypto.randomUUID` is secure-context only | Add transaction, split, import, saved view, tracker, venture and Pip all fail from a LAN phone | Secure-context-only API called from insecure context | `src/lib/random-id.ts`; seven client call sites use it | `tests/random-id.test.ts`, `tests/api-client.test.ts`, `e2e/lan-http.spec.ts` (manual transaction) | Mutations work from a phone over plain HTTP on the home network | Fixed; E2E covers the manual transaction, saved-view/import/Pip LAN specs still to add |
| C-02 | P1 | `sheet-import-card`, install card, service worker | Web/UI owner | 1.1.0 | Phone over LAN HTTP | Clipboard buttons fail; PWA/offline is not available | Secure-context APIs | Clipboard buttons hidden on insecure context with a fallback note; install card never renders without `beforeinstallprompt`; textarea fallback already present | `tests/components/sheet-import-card.test.tsx` (both capability states) | Paste fallback explained on HTTP | Fixed in code; a real insecure-context device check is still required |
| H-01 | P2 | README, scorecard, release notes | Docs owner | 1.0.0-1.1.0 | Compare test counts | None directly; erodes trust | Three hand-maintained numbers | This ledger names one measured source; badge work remains | Documentation review | Test counts come from CI | Open |
| H-02 | P2 | `docs/qa/scorecard.md` | QA owner | 1.1.0 | Compare scorecard with `coverage/coverage-summary.json` | None | Stale hand-written numbers | Scorecard updated to 88.98/86.47/88.04/75.81 with the artifact named | Documentation review | Coverage reported from the artifact | Fixed |
| H-03 | P2 | `docs/qa/test-matrix.md`, `qa/reports/load.json`, `scripts/qa/load-lib.mjs` | QA owner | 1.1.0 | Compare 69ms/64ms with the 1-connection run | None | Baseline had no configuration, and `summarize` treated autocannon's request-stat object as a number, so errors became `NaN` and a dead server looked green | Test matrix states rows/connections/duration/seed; `summarize` now counts `requests.total`, reports 100% when every attempt fails, and the load gate fails on errors | `tests/load-lib.test.ts`, `npm run test:load`, `npm run check:perf` | Performance numbers are reproducible | Fixed in code; perf regression check still needs the Linux reference image |
| H-04 | P2 | `SECURITY.md` | Docs owner | 1.1.0 | Compare Puppeteer mentions | None | Doc claimed the whole tree stays on 24; direct dep is 25.17.0 and 24.43.1 is nested in both scrapers | Wording corrected | Documentation review | Dependency statement matches the lockfile | Fixed |
| H-05 | P2 | `SECURITY.md`, `.trivyignore`, register | Security owner | 1.1.0 | Compare "6 advisories" with two CVEs | None | Two sources counted different units | `docs/qa/security-findings.md` records advisories, package-level findings and CVEs separately | Documentation review | One register explains both counts | Fixed |
| H-06 | P2 | CHANGELOG, Pip agent | Docs owner | 1.0.0-1.1.0 | Search for U+FFFD and mojibake | Garbled release notes and truncated text | Wrong code-page save | CHANGELOG em dash and `agent.ts` ellipsis repaired; `scripts/check-encoding.mjs` wired into `qa:all` and CI | `npm run check:encoding` | Encoding regressions fail CI | Fixed |
| H-07 | P2 | `docs/qa/gap-register.md` | Docs owner | 1.0.0-1.1.0 | Header still says v1.0 | None | Not updated after 1.1.0 | Header and status language updated; remaining deferred rows have owner/priority | Documentation review | Gap register describes the current release | Fixed |
| H-08 | P2 | GitHub settings | Maintainer | 1.1.0 | Compare ruleset with `docs/qa/github-settings.md` | None | `visual`/`dependency-review` advisory, release environment unused, sole-maintainer bypass | Recorded as a deviation with owner and date; requires repository access | Documentation review | Drift is a finding, not silence | Open |
| H-09 | P2 | `src/components/**` hooks | Web/UI owner | 1.1.0 | Review every `eslint-disable` | None directly | Some state-in-effect disables were never explained | Each remaining disable reviewed; the clipboard capability read has a reason | Lint | Hook suppressions are justified | Partial |
| H-10 | P2 | `src/components/**` | QA owner | 1.1.0 | Component coverage floor 6/4/4/6 | None | Risk components have little render coverage | Added `sheet-import-card` capability tests; the line floor was raised to 7 | `test:coverage:components` | Component floor rises gradually | Partial |
| D-01 | P1 | `package.json`, lockfile, SBOM | Build owner | 1.1.1 | `npm sbom` failed with `ESBOMPROBLEMS` | No release SBOM | ESLint 10 did not satisfy the Next plugins' `<=9` peers; `proxy-agent` was hoisted to 6.5.0 for `@puppeteer/browsers` 3.x | ESLint `^9.39.5`; `proxy-agent@8.0.3` dev pin; `knip` ignore for the pin | `npm sbom --omit=dev --sbom-format=cyclonedx`, `qa:all` | SBOM generated (CycloneDX 1.5, 231 components) | Fixed |
| D-02 | P1 | `Dockerfile` | Ops owner | 1.1.1 | `trivy image --ignore-unfixed` found fixable HIGH | Release image gate red | Cached apt layer kept old `libcups2`/`zlib1g` | Explicit `apt-get install --only-upgrade libcups2 zlib1g`; rebuild | `trivy image --ignore-unfixed` | 0 fixable HIGH/CRITICAL; 139 unfixable accepted with expiry | Fixed |
| D-03 | P3 | `playwright.config.ts`, `ci.yml`, `release.yml` | Web/UI owner | 1.1.1 | A local Linux repro without `CI=1` selected Chrome, which the image lacks | None: CI already set `CI=1`, so this was a repro mistake, not a shipped bug | Browser choice depended on an implicit CI flag | Added explicit `PENNY_E2E_CHANNEL=chromium` in CI/release and a conditional `CHANNEL` | Visual 81/81, `e2e:p0` 29/29 with bundled Chromium | Linux reproduction is explicit | Fixed |
| D-04 | P2 | `security-dynamic.yml`, `security/zap/*.conf` | Security owner | 1.1.1 | ZAP baseline aborted on `-c baseline.conf` (`-config` lines are not rule config) | DAST workflow could never pass | CLI options were passed as a rules file | Files are `key=value` properties loaded with `-configfile`; API job runs `-S` | Docker ZAP baseline 0 FAIL/0 WARN; API safe 0 FAIL/0 WARN | DAST gate runs as written | Fixed |

## P0/P1 status

- C-01 fixed in code and unit-tested. `e2e/lan-http.spec.ts` runs a manual transaction with
  `crypto.randomUUID` removed. Split, import, saved view and Pip use the same helper but still want
  their own LAN-origin assertions.
- C-02 code fixed and component-tested; a real insecure-context device check is still required.
- No other P0 or P1 is open in this ledger.

## Release gate status (2026-12-02)

Green on 2026-12-02:

- Windows: `npm ci --ignore-scripts` from the lockfile (1,446 packages), then `npm run qa:all` on
  the same tree: typegen, typecheck, lint, format, encoding, knip, OpenAPI, test focus, security
  gate, coverage and component coverage.
- Windows: `npm run e2e:p0` (29 passed / 20 skipped, both Chrome and bundled Chromium),
  `npm run e2e:rest`, `npm run qa:chaos`, `npm run restore:drill`, `npm run test:soak` (600s),
  `npm run check:flake` and `npm run test:mutation`.
- Linux container: `npm run test:load` on a native Docker volume and `npm run check:perf`:
  0 errors, p95 home 4 / transactions 8 / budgets 4 / overview 25 / summary 26ms, within budget and
  within 10% of the reference baseline. A Windows bind-mount run was discarded as an I/O artifact.
- Linux Playwright image: `npm run visual` 81/81 with bundled Chromium (81 baselines).
- Trivy image: `--ignore-unfixed` reports 0 HIGH/CRITICAL after the Dockerfile upgrades
  `libcups2`/`zlib1g`; the unfiltered 139 (135 High, 4 Critical) are `will_not_fix`/`fix_deferred`
  and recorded in the register with an expiry.
- ZAP in Docker: baseline 0 FAIL / 0 WARN / 67 PASS; OpenAPI safe scan 0 FAIL / 0 WARN / 120 PASS.
- SBOM: `npm sbom --omit=dev`: CycloneDX 1.5, 231 components, saved at
  `qa/reports/sbom.cdx.json` (ignored, for the release job).
- Maintainer export: Code Scanning 0, Secret Scanning 0, Dependabot 18 development-only findings,
  cleared after the release by the `tar@8.0.5` and `minimatch@11.0.10` overrides in
  `docs/qa/security-findings.md`.
- Upgrade fixture: the existing `qa/.load-data` database (migrations 001-104) opened and served
  under the 1.1.1 build. There is no migration in this release, so rollback is code-only.

Still open:

- Checksums, signed tag and provenance need the release workflow and the maintainer's signing key.
- A real phone over `http://<LAN-IP>:41234` and a real insecure-context device check.
- The ZAP active scan is intentionally out of scope; the API job runs a safe baseline.

The working tree is not committed. Tag `v1.1.1` only after the maintainer reviews and signs the
release commit; the version is set so the candidate commit is identifiable.
