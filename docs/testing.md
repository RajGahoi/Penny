# Testing and QA

Penny is tested in seven layers. Each layer has one job, so a failure points at the layer that
owns it instead of at "something in the app". The pipeline order, commands and owners below are
the contract; a change that skips a layer needs a reason in the PR.

```
L6  Security assurance      ASVS/WSTG, DAST, fuzz, authz matrix, supply chain   (Vitest, ZAP)
L5  Non-functional          load, soak, perf budgets, restore drill             (scripts, nightly)
L4  Full-stack E2E          Playwright: auth, CRUD, import, backup, lock, a11y  (e2e/)
L3  Contract / integration  real handlers, real SQLite, OpenAPI, migrations     (Vitest)
L2  Component               React Testing Library + happy-dom + axe             (Vitest)
L1  Unit                    pure logic, parsers, money, dates, crypto, redaction (Vitest)
L0  Static / policy         tsc, ESLint, Prettier, knip, allowlist, headers     (CI)
```

## Commands

| Command                                                | Layer    | What it proves                                                                                                                               |
| ------------------------------------------------------ | -------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run typegen && npm run typecheck`                 | L0       | Next route types and the TypeScript program compile.                                                                                         |
| `npm run lint`, `npm run format:check`, `npm run knip` | L0       | No warnings, formatting drift or dead exports.                                                                                               |
| `npm run security:gate`                                | L0/L6    | Reviewed dependency allowlist, registry signatures, no critical advisories.                                                                  |
| `npm run test:unit`                                    | L1/L3/L6 | Everything in `tests/` except components and fuzz.                                                                                           |
| `npm run test:components`                              | L2       | `tests/components/**/*.test.tsx` in happy-dom.                                                                                               |
| `npm run test:fuzz`                                    | L6       | Property tests in `tests/fuzz/` with a fixed seed.                                                                                           |
| `npm run test:mutation`                                | L1       | Stryker on the critical money, dedupe and import code; `ignoreStatic`, ratcheted gate.                                                       |
| `npm run test:coverage`                                | L0-L3    | All projects with the coverage floors in `vitest.config.ts`.                                                                                 |
| `npm run check:diff-coverage`                          | L0-L3    | Every changed source file stays at 90% line coverage (needs `--base` in CI).                                                                 |
| `npm run test:changed`                                 | L1-L3    | Tests related to the files you changed (`vitest related`).                                                                                   |
| `npm run test:a11y`                                    | L4       | axe on 12 main routes, light and dark, after a 200 and a single H1.                                                                          |
| `npm run e2e:p0`                                       | L4       | The `@p0` flows and route gate only; the inventory is `docs/qa/p0-flows.md`.                                                                 |
| `npm run e2e:rest`                                     | L4       | Everything not tagged `@p0`; CI runs it after the P0 gate.                                                                                   |
| `npm run e2e`, `npm run e2e:full`                      | L4       | Full Playwright suite against a production build: P0, then the rest on the same build.                                                       |
| `PENNY_ROUTE_TIER=full npm run e2e:full`               | L4       | Discovers every static `page.tsx` and sweeps it (nightly).                                                                                   |
| `npm run visual`                                       | L4       | 20 screens x 4 light/dark desktop/mobile combinations, compared on Linux; seeds its own household with `--no-deps`.                          |
| `npm run visual:update`                                | L4       | Regenerates the baselines; run it only in the pinned Playwright Linux image.                                                                 |
| `npm run qa:chaos`                                     | L5       | SQLite lock, concurrent claims, interrupted restore and a failed backup write.                                                               |
| `npm run test:load`, `npm run test:soak`               | L5       | p95 budget and mixed-load error rate (needs a running server, see `qa/README.md`).                                                           |
| `npm run qa:seed-load`                                 | L5       | Deterministic 36k-row database for the load gate.                                                                                            |
| `npm run qa:profile-home`                              | L5       | Prints the query plan and average time for each `/api/home` section.                                                                         |
| `npm run check:flake`                                  | L5       | Fails when more than 1% of the nightly E2E tests were flaky.                                                                                 |
| `npm run check:perf`                                   | L5       | Compares the latest load report with `qa/perf-baseline.json`.                                                                                |
| `npm run restore:drill`                                | L5       | A backup restores into a fresh folder.                                                                                                       |
| `npm run check:openapi`                                | L3       | `docs/api/openapi.json` matches the route manifest.                                                                                          |
| `npm run check:openapi:break -- --base <base.json>`    | L3       | A PR cannot remove or break an API shape.                                                                                                    |
| `npm run check:test-focus`                             | L0       | No `.only`, no unexplained `.skip`/`.todo`.                                                                                                  |
| `npm run qa:all`                                       | L0-L3    | The local blocking gate: typegen, typecheck, lint, format, knip, OpenAPI drift, test focus, security gate, coverage and the component floor. |
| `npm run qa:full`                                      | L0-L5    | `qa:all`, then full E2E, load and the perf comparison.                                                                                       |
| `npm run qa:install -- --scope=source`                 | L0       | Setup/install contracts, idempotent hosts block and netstat parsing.                                                                         |
| `npm run qa:install -- --scope=docker`                 | L0       | `docker compose config` with isolated container, volume and project names.                                                                   |
| `npm run qa:install -- --scope=upgrade`                | L3       | A 001–105 database upgrades with migration 106 and the existing migration guards.                                                            |
| `npm run coverage:gaps`                                | L0-L3    | Files below 90 lines / 85 branches from both coverage summaries, worst first, with an owner.                                                  |
| `npm run sonar:scan`, `sonar:issues`, `sonar:gate`     | L0/L6    | Self-hosted SonarQube scan, finding export to `qa/reports/sonar/`, and the quality gate.                                                     |

`qa:all` is the one command a contributor runs before a PR. `qa:full` needs a built app and a
running server, so CI runs those tiers in separate jobs.

## Layers in detail

### L0 static and policy

`next typegen` must run before `tsc --noEmit`; Next 16 generates the `PageProps` types into
`.next/types`. ESLint runs with `--max-warnings 0`. Prettier owns formatting of `src`, `tests`,
`e2e` and `scripts`. knip refuses an unused export or dependency.

Policy is code and is tested like code: `tests/security-headers.test.ts` and
`tests/security/headers.test.ts` read `next.config.ts`, and `tests/dependency-allowlist.test.ts`
checks the reviewed pins in `security/dependency-allowlist.json`.

### L1 unit

Pure logic lives in `src/lib` and `src/server`, and its tests sit in `tests/*.test.ts`. Money,
dates, parsers, allocation, dedupe, crypto and redaction are the priority: a regression there
costs data or money. Use `vi.setSystemTime` for dates (never `new Date()` in an assertion) and
`fast-check` with a fixed seed for invariants.

### L2 component

Component tests render client components in happy-dom through
`tests/components/helpers.tsx`:

```bash
npm run test:components
npm run test:coverage:components   # component coverage floor, ratcheted in its config
```

- `next-intl` and `next/navigation` are replaced by the deterministic doubles in `tests/mocks/`.
  Copy assertions use `namespace.key`, so a copy edit does not break a test.
- `renderWithQuery` wraps the tree in a fresh QueryClient with retries off.
- `stubFetch` returns a real promise, like `fetch`.
- Every component test covers render, the main interaction, the error or empty state, keyboard
  where the control supports it, and `expectNoSeriousA11yViolations` (axe, serious or critical).

Do not test Server Components here. Test the client component that receives their data.

### L3 contract and integration

- `tests/api-contract.test.ts` calls every route module with malformed input and fails any 5xx.
- `tests/response-contract.test.ts` checks the shared error shape and refuses credential fields
  in any JSON response.
- `tests/route-manifest.test.ts` requires every `route.ts` to be declared in
  `tests/fixtures/route-policy.ts` with its exact methods.
- `tests/openapi.test.ts` builds the OpenAPI document from that manifest, compares it with
  `docs/api/openapi.json`, and checks the client (`src/lib/api.ts`) only calls declared paths.
- Migration tests apply every SQL file to a real database and verify the schema and data moves.

### L4 end to end

Playwright builds the app and serves it on port 3100 with an isolated `e2e/.data` folder. The
webServer never reuses an existing server, so a test can never attach to a developer's real data.
Projects run in one dependency chain so state-mutating specs cannot race:
`desktop` + `mobile` + `a11y` -> `flows` (onboarding) -> `imports` (text import) -> `lock`
(passkey) -> `profiles` -> `backup` (replaces the database) -> `visual` -> `auth` (leaves
`app_users` behind, so it is last).
The disposable database is deleted at the next invocation.

The P0 inventory is in `docs/qa/p0-flows.md`: a journey that can lose money, data or access. A P0
test is tagged `@p0`; `e2e:p0` runs exactly that set and `e2e:rest` runs everything else.

`e2e/routes.spec.ts` has two tiers. Tier B, on every PR, checks 12 core routes for status 200, one
H1, horizontal overflow and a framework error. Tier A, nightly with `PENNY_ROUTE_TIER=full`,
discovers every static `page.tsx`, skips dynamic segments and the state routes (`/setup`,
`/welcome`, `/lock`, `/profiles`, `/access`), and runs the same checks.

`e2e/a11y.spec.ts` runs axe on 12 main routes in light and dark, after asserting status 200 and an
H1. Colour contrast is covered by `tests/theme-contrast.test.ts` against the token pairs, so axe
skips that one rule. A release also runs the manual keyboard and screen-reader charter in
`docs/qa/test-matrix.md`.

### L5 non-functional

`scripts/qa/seed-load.mjs` builds a deterministic 36k-transaction database. The nightly job starts
that server, runs the load and soak gates, then `check-perf`, and uploads `qa/reports`.
`scripts/load-test.mjs` uses autocannon and fails above the p95 budget in `qa/perf-baseline.json`.
`scripts/soak-test.mjs` runs mixed reads for the configured window and fails on any error or a p95
breach. `scripts/check-perf.mjs` compares the latest report with the recorded baseline and fails a
regression above 10% and more than 5ms absolute (the floor ignores timer noise on single-digit
endpoints). A budget is never raised to green a build. When the budget fails,
`npm run qa:profile-home` prints each `getHome` section's query plan and average time against the
same 36k seed.

`tests/chaos/` covers a second SQLite writer holding the lock, two sync claims for one lease, an
interrupted restore, a duplicate replay and a failed backup write. `scripts/qa/flake-report.mjs`
reads the nightly Playwright JSON and fails above 1% flaky; the nightly job also repeats P0 three
times.

`npm run restore:drill` proves an encrypted backup restores into a new data folder.

### L6 security assurance

- `tests/security/authz.test.ts` runs the real proxy for every route, method and role from the
  manifest: anon, viewer, editor, admin, foreign workspace, plus the device-token path.
- `tests/security/csrf.test.ts` covers missing, null, cross-site and same-origin Origin/Referer
  and Sec-Fetch-Site.
- `tests/security/host.test.ts` covers DNS rebinding, lookalikes, userinfo, trailing dots and
  missing Host headers.
- `tests/security/remote-jwt.test.ts` covers alg=none, kid confusion, bad signature, expiry,
  audience and issuer, an empty JWKS and a stale cache.
- `tests/security/injection.test.ts`, `paths.test.ts`, `crypto.test.ts`, `redaction.test.ts` and
  `ratelimit.test.ts` cover formula injection, log injection, restore traversal, AES-GCM tamper,
  audit redaction and brute-force lockout.
- `tests/fuzz/` covers statement parsers, zip workbooks, bounded bodies, URLs, backup tamper,
  Zod schemas and regex worst cases.

## Test data

- Every Vitest file gets its own `PENNY_DATA_DIR` from `tests/setup-data-dir.ts`. A test that
  needs a specific folder sets it before importing `@/server/db`.
- Builders belong in `tests/factories/`; reusable fixtures in `tests/fixtures/`.
- Bank statements are synthetic. Never commit a real statement, account number, password, token
  or screenshot with real data. `npm run check:anonymity` guards the repository.
- Time-dependent code is tested with `vi.setSystemTime` or Playwright's clock, in
  `Asia/Jerusalem`, including DST, 29 February, year boundaries and Friday evenings.
- Randomness is seeded. A fuzz failure prints its seed; add it to the test before fixing.

## Flaky policy

- A retry never hides a failure. The PR suite allows one retry only for E2E infrastructure. The
  nightly suite runs with `PENNY_E2E_FAIL_ON_FLAKY=1`, so a retry that only passed the second time
  is a failure.
- Every flake gets a `flaky` issue (`.github/ISSUE_TEMPLATE/flaky_test.yml`) and a quarantine
  entry. A quarantined test is skipped with `// quarantine: #issue` on the line or the line above,
  and an owner. It is not deleted, and it is not allowed to sit there for more than two weeks.
- `npm run check:flake` parses `test-results/results.json`, writes `qa/reports/flake.json` and fails
  when more than 1% of executed tests were flaky. Nightly runs it after the full E2E job.
- `check:test-focus` refuses a committed `.only` and an unconditional `.skip` or `.todo` without a
  quarantine issue. A conditional platform guard such as `test.skip(isMobile, "reason")` is allowed.
- A flake above 1% of nightly runs blocks the release gate.

## Adding tests

**A new route**

1. Add `src/app/api/.../route.ts` with `export const METHOD = handle(...)`.
2. Add the path, methods, roles, workspace scoping, body limit and rate limit to
   `tests/fixtures/route-policy.ts`. `tests/route-manifest.test.ts` fails until you do.
3. Add a focused integration test with real SQLite for the success path and the main failure.
4. Run `npm run docs:openapi` to update `docs/api/openapi.json`.
5. If the route touches money, files, auth or the proxy, add a negative security test.

**A new component**

1. Put it under `src/components/<area>/` (not `ui/`, which is vendored).
2. Add `tests/components/<name>.test.tsx` with render, interaction, error or empty, keyboard and
   axe.
3. If it fetches, stub `fetch` with `stubFetch`; if it uses react-query, use `renderWithQuery`.

**A new migration**

1. Add the SQL file with the next number.
2. Extend a migration test that applies the previous schema, seeds a row and applies the new file.
3. Check that a backup made before the migration still restores.

**A new dependency**

1. Pin an exact version in `package.json`.
2. Update `security/dependency-allowlist.json` only when it is part of the sensitive scraper or
   browser stack.
3. Run `npm run security:gate` and review the lockfile diff.

## What is not covered

- Bank and pension scraping is not tested against real institutions. The scrapers are third-party
  libraries; their network access is stubbed or skipped.
- Routes that talk to a model provider, Telegram, market data or Chromium are exempt from the
  route sweep for that reason, each with its reason in the `SKIP` table.
- A qualified external penetration test is out of scope. The target is OWASP ASVS Level 2 plus a
  repeatable internal WSTG playbook, not a claim of immunity.
