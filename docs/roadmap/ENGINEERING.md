# Engineering and product quality

**Status:** living document · **Updated:** 2026-12-02 · **Version:** 1.0
**Canonical product roadmap:** [ROADMAP.md](../../ROADMAP.md)
**Local board:** [board.html](board.html)

> **One line:** The product roadmap says what a household needs. This document says what the app needs to be trusted, fast, secure, maintainable and shippable as a 10/10 MVP OP.

> **Rule:** No licence assumption, no cloud dependency, no over-engineering. Build the smallest system that is correct, observable, tested and repairable.

---

## 1. What "10/10 MVP OP" means

MVP OP is not "a demo that works". It is the smallest complete product that a household can trust with real money and a contributor can maintain.

| # | Criterion | Evidence |
|---|---|---|
| 1 | Install in under 5 minutes, offline, no account | Installer, first-run, demo data |
| 2 | Every bank and file path has a fallback | 18 providers, CSV/OFX/QIF/PDF, manual |
| 3 | No data loss | Backup, restore drill, migration tests, export and wipe |
| 4 | Money math is exact and explainable | Money tests, evidence, as-of dates |
| 5 | Fast at 36k rows | p95 budgets, `check:perf`, cold-start budget |
| 6 | Secure by default | Keychain, SQLCipher, authz matrix, CSP, 0 critical |
| 7 | Accessible and bilingual | WCAG 2.2 AA, keyboard, screen reader, RTL, English parity |
| 8 | Tested at every layer | 90/85 coverage, 80 mutation, 0 flaky P0, visual and a11y |
| 9 | Repairable | Logs, diagnostics bundle, health checks, runbooks |
| 10 | Shippable | Signed tag, SBOM, provenance, rollback, release gate |
| 11 | Local-first | No licence, no open banking API, no universal provider connection |
| 12 | Community-ready | Good first issues, docs, ADRs, one-command setup |

**Not in MVP OP:** microservices, Kubernetes, cloud database, multi-tenant SaaS, event sourcing, GraphQL, message broker, native mobile before PWA, a plugin marketplace.

---

## 2. Engineering principles

- **One command.** `npm run qa:all` must remain the fast, honest gate.
- **Evidence or it did not happen.** A check is green only when the artifact exists on `main`.
- **Small surface.** Prefer a route, a pure function and a test over a framework.
- **Local first.** No licence, no API key, no cloud credential.
- **One source of truth per fact.** Status in `roadmap.json`; schema in migrations; contracts in Zod and OpenAPI.
- **Measure before optimizing.** Record rows, connections, duration and seed with every performance number.
- **Repair before rewrite.** A clear error, a retry and a fallback beat a new architecture.
- **No hidden work.** Every background job has an owner, a retry policy and a visible state.

---

## 3. Technical gap register

Status: **Covered**, **Partial**, **Missing**, **Debt** (works but needs a planned fix), **Skip** (not needed now).

### Backend and API

| Gap | Status | Epic |
|---|---|---|
| Route validation coverage for every method and body | Partial | E1 |
| One error envelope and error taxonomy across routes | Partial | E1 |
| Idempotency on every mutation | Partial | E1 |
| Pagination, sorting and filtering on every list | Partial | E1, E5 |
| API versioning and deprecation policy | Missing | E1 |
| OpenAPI completeness and drift gate | Partial | E1 |
| Contract tests for every route | Partial | E1, E6 |
| Per-route rate limits and body/timeout budgets | Partial | E1, E4 |
| Graceful shutdown and task drain | Partial | E1, E10 |
| Background job queue, retries and dead-letter | Partial | E3 |
| SQLite lock handling and writer serialization | Partial | E2 |
| Query N+1 and cache invalidation | Partial | E5 |
| Feature flags and safe config | Missing | E16 |
| Local connector SDK and runner | Missing | E16 |
| Authz matrix and route policy | Covered | Keep |

### Database and data

| Gap | Status | Epic |
|---|---|---|
| OS keychain instead of a key file | Missing | E4 |
| SQLCipher for the database | Missing | E4 |
| Key rotation and re-encryption | Missing | E4 |
| Migration rollback and downgrade test | Partial | E2 |
| Migration tests for every migration | Partial | E2, E6 |
| Index coverage and query-plan review | Partial | E2, E5 |
| Data reconciliation on every view | Partial | E2 |
| FX rate provenance and as-of | Partial | E2 |
| Timezone and date-boundary rules | Partial | E2 |
| Soft delete, retention and purge policy | Partial | E2 |
| Export and wipe for every new table | Partial | E2 |
| Backup integrity and restore RTO | Partial | E2, E11 |
| Audit log for sensitive actions | Missing | E4, E10 |
| Schema docs and ERD | Missing | E12 |
| Duplicate confidence and data quality | Partial | E3 |
| Large database size and vacuum | Partial | E5 |

### Sync, import and connectors

| Gap | Status | Epic |
|---|---|---|
| Provider coverage and beta exit criteria | Partial | E3 |
| Scraper breakage, fixtures and health | Partial | E3 |
| 2FA and OTP flows | Partial | E3 |
| Staleness and connection health badge | Partial | E3 |
| Retry, backoff and dead-letter | Partial | E3 |
| CSV, OFX, QIF, PDF and Excel parsers | Partial | E15 |
| Broker, pension and insurance imports | Partial | E15 |
| Dedupe, undo and confidence | Partial | E3 |
| Reconciliation after import | Partial | E2, E3 |
| Manual fallback and file import | Covered | Keep |
| Local connector runner with no cloud | Missing | E16 |
| No universal provider promise | Covered | Keep |

### Security and privacy

| Gap | Status | Epic |
|---|---|---|
| OS keychain for the encryption key | Missing | E4 |
| SQLCipher at rest | Missing | E4 |
| Scraper process or container isolation | Missing | E4 |
| External penetration test | Missing | E4 |
| Active ZAP scan in weekly job | Missing | E4 |
| Passkeys and device session management | Partial | E4 |
| Session revocation and suspicious login | Partial | E4 |
| Key rotation and backup re-wrap | Missing | E4 |
| CSP, CSRF, host guard and authz | Covered | Keep |
| Log and support-bundle redaction | Partial | E10 |
| SBOM, dependency review and provenance | Partial | E11 |
| Privacy law, retention and deletion | Partial | E2, E4 |
| Remote access and LAN boundary | Partial | E4, E9 |
| Incident response and disclosure | Missing | E10, E12 |

### Performance and scale

| Gap | Status | Epic |
|---|---|---|
| p95 budgets for every main route | Partial | E5 |
| 36k-row baseline and seed recording | Covered | Keep |
| 100k-row and large-import test | Missing | E5 |
| Cold start and first paint budget | Partial | E5 |
| Frontend bundle budget | Partial | E5, E7 |
| Memory and database size budget | Partial | E5 |
| N+1 and slow-query profiling | Partial | E5 |
| Virtualized large tables | Partial | E7 |
| Chart rendering at large data sets | Partial | E7 |
| Sync and import speed | Partial | E3, E5 |
| Backup and restore time budget | Partial | E2, E11 |

### Frontend and UI

| Gap | Status | Epic |
|---|---|---|
| Design tokens and component system | Partial | E7 |
| Component test coverage | Partial | E6, E7 |
| Loading, empty, error and stale states | Partial | E7, E13 |
| Form validation and inline errors | Partial | E7 |
| Optimistic updates and rollback | Partial | E8 |
| Error boundaries and retry | Partial | E8 |
| Large-table virtualization | Partial | E7 |
| Accessible charts and tables | Partial | E7, E14 |
| RTL edge cases and mixed content | Partial | E14 |
| Mobile Safari and real devices | Missing | E9 |
| Keyboard path and focus return | Partial | E14 |
| Screen reader labels and live regions | Partial | E14 |
| Contrast and 200% zoom | Partial | E14 |
| Reduced motion | Partial | E14 |
| Print and export views | Partial | E13, E15 |
| First-run and onboarding | Partial | E13 |
| Search, filter, bulk action and undo | Partial | E13 |
| Notifications and quiet hours | Partial | E13 |
| Hydration and bundle size | Partial | E5, E8 |
| Visual consistency across screens | Partial | E7 |

### Mobile, PWA and desktop

| Gap | Status | Epic |
|---|---|---|
| PWA install and offline read | Covered | Keep |
| Safe areas and mobile navigation | Partial | E9 |
| Real-device matrix | Missing | E9 |
| Safari and iOS storage limits | Missing | E9 |
| Desktop installer size and update | Partial | E11, E9 |
| Crash reporting and diagnostics | Missing | E10 |
| LAN and remote access on mobile | Partial | E4, E9 |
| Native app | Skip for MVP | None |
| Push notifications | Skip for MVP | None |

### Testing and quality

| Gap | Status | Epic |
|---|---|---|
| Line coverage 90 and branch 85 | Partial | E6 |
| Component coverage floor | Partial | E6 |
| Mutation score 80 | Partial | E6 |
| Nightly E2E history and 0 flake | Partial | E6 |
| Visual baselines on Linux | Covered | Keep |
| Accessibility axe and contrast | Partial | E6, E14 |
| Fuzz and property tests | Partial | E6 |
| Chaos, soak and restore history | Partial | E6 |
| Migration tests | Partial | E2, E6 |
| Real-device tests | Missing | E9 |
| Upgrade and downgrade tests | Missing | E11 |
| Data reconciliation tests for new views | Partial | E2, E6 |

### DevOps and release

| Gap | Status | Epic |
|---|---|---|
| One-command QA | Covered | Keep |
| Windows and Linux CI matrix | Partial | E11 |
| Pinned images and toolchain | Covered | Keep |
| Signed tags | Partial | E11 |
| SBOM and provenance | Partial | E11 |
| Release notes and changelog | Partial | E11 |
| Rollback and failed-update recovery | Partial | E11 |
| Auto-update | Partial | E11 |
| Health checks and startup probe | Partial | E10 |
| Support bundle and diagnostics | Partial | E10 |
| Crash reports, opt-in | Missing | E10 |
| Incident response runbook | Missing | E12 |

### Docs and developer experience

| Gap | Status | Epic |
|---|---|---|
| Architecture docs and ADRs | Partial | E12 |
| API docs and examples | Partial | E1, E12 |
| Component docs | Missing | E7, E12 |
| Runbooks and incident playbooks | Partial | E12 |
| Contributor onboarding | Partial | E12 |
| Good first issues | Partial | E12 |
| Code owners and review SLA | Covered | Keep |
| Local roadmap board | Covered | Keep |
| Demo data and dev setup | Covered | Keep |
| Debugging and profiling guide | Missing | E12 |

### Architecture and modularity

| Gap | Status | Epic |
|---|---|---|
| Server and client boundaries | Partial | E16 |
| Route policy and generated contracts | Covered | Keep |
| Shared types, Zod and OpenAPI | Partial | E1, E16 |
| Feature flags and safe rollout | Missing | E16 |
| Local connector SDK | Missing | E16 |
| Dependency direction and module boundaries | Partial | E16 |
| Error taxonomy and retry semantics | Partial | E1, E16 |
| No licence and no cloud dependency | Covered | Keep |
| Microservices and Kubernetes | Skip | None |

---

## 4. Engineering epics E1 to E16

### E1 · Backend contracts and validation
`P0` · `L` · `Backend/API` · `#area:trust`

**Outcome:** Every route has one validation path, one error envelope, idempotency where it matters and a contract test.
**Build:**
- [ ] One request/response contract per route, generated into OpenAPI.
- [ ] Idempotency keys for mutations that can retry.
- [ ] Pagination, sorting and filtering on every list.
- [ ] Per-route body, timeout and rate budgets.
- [ ] API versioning and deprecation policy.
**First slice:** Add a missing contract test and error case to one route.
**Done when:** A new route cannot ship without a contract, an authz entry and a test.
**Avoid:** GraphQL, RPC frameworks, a second API layer.

### E2 · Database, migrations and data integrity
`P0` · `L` · `Data/SQL` · `#area:trust`

**Outcome:** Schema changes are reversible, tested, documented and reconciled; data is not lost.
**Build:**
- [ ] Migration rollback or a documented forward-fix for every migration.
- [ ] Index and query-plan review for every new query.
- [ ] Reconciliation on every new view.
- [ ] Export, wipe and restore for every new table.
- [ ] Retention, soft delete and purge policy.
**First slice:** Add a migration test and a reconciliation check for one new table.
**Done when:** A restore drill and a reconciliation pass cover the changed schema.
**Avoid:** an ORM rewrite, event sourcing, a second database.

### E3 · Sync, import and connector reliability
`P0` · `L` · `Backend/Data` · `#area:connections`

**Outcome:** Every connector and parser has fixtures, health, retries, a fallback and a visible failure.
**Build:**
- [ ] Provider health, staleness and beta badge.
- [ ] Retry, backoff and dead-letter.
- [ ] Fixtures for every parser and every failure mode.
- [ ] Dedupe, undo and confidence.
- [ ] Manual and file fallback for every connector.
**First slice:** Add a failure fixture and a health check to one provider.
**Done when:** A broken provider never looks like fresh data.
**Avoid:** universal coverage promises, cloud aggregation, licensed APIs.

### E4 · Security, keys and process isolation
`P0` · `L` · `Security` · `#area:trust` `#security`

**Outcome:** Secrets are in the OS keychain, the database is encrypted at rest, scrapers are isolated and the authz matrix is enforced.
**Build:**
- [ ] OS keychain for the key, with a migration path.
- [ ] SQLCipher or an equivalent at-rest plan.
- [ ] Scraper process or container isolation.
- [ ] Key rotation, backup re-wrap and recovery.
- [ ] External penetration test and active ZAP.
**First slice:** Add a session-revocation and key-rotation test.
**Done when:** A disk copy of the data folder does not expose credentials or plaintext transactions.
**Avoid:** custom crypto, a cloud KMS dependency, security theater.

### E5 · Performance and scale
`P1` · `L` · `Fullstack` · `#area:trust`

**Outcome:** Every main route meets a p95 budget at 36k rows, and a 100k-row test shows the next limit.
**Build:**
- [ ] p95 budgets for home, transactions, budgets, overview and summary.
- [ ] Cold start and bundle budgets.
- [ ] 100k-row seed and load test.
- [ ] Query profiling and cache invalidation.
- [ ] Virtualized tables and lazy charts.
**First slice:** Profile one slow endpoint and record the before and after.
**Done when:** `check:perf` is green on the native-volume Linux configuration.
**Avoid:** premature caching, a CDN, a second data store.

### E6 · Test pyramid and quality gates
`P0` · `L` · `QA` · `#type:test`

**Outcome:** 90/85 coverage, 80 mutation, 0 flaky P0, and a nightly history on `main`.
**Build:**
- [ ] Close the uncovered tail: scrapers, bot, jobs, pension, api client, business components.
- [ ] Component coverage floor and risk-based round.
- [ ] Mutation target on the critical set.
- [ ] Nightly P0 repeat and flake history.
- [ ] Real-device and upgrade tests.
**First slice:** Add a test for one uncovered critical file and raise the floor.
**Done when:** The release commit has a CI artifact for every gate.
**Avoid:** snapshot-only tests, retries that hide flake, coverage theater.

### E7 · Frontend foundation and design system
`P1` · `L` · `Frontend` · `#area:trust`

**Outcome:** One set of tokens and components, with loading, empty, error, stale and keyboard states.
**Build:**
- [ ] Tokens for colour, spacing, type, radius and motion.
- [ ] A small component set with tests and docs.
- [ ] A standard page shell: loading, empty, error, stale.
- [ ] Accessible tables, charts and forms.
- [ ] Visual consistency across the main screens.
**First slice:** Add a component test and an empty state to one screen.
**Done when:** A new screen composes existing primitives, not new one-off styles.
**Avoid:** a second design system, Storybook as a required dependency, animation for its own sake.

### E8 · Frontend data, state and offline
`P1` · `M` · `Frontend` · `#area:trust`

**Outcome:** Data fetching, caching, optimistic updates, error boundaries and offline read are predictable.
**Build:**
- [ ] One fetch/cache pattern and invalidation rules.
- [ ] Optimistic update plus rollback on failure.
- [ ] Error boundary per major area.
- [ ] Offline read and reconnect refresh.
- [ ] Hydration and bundle budget.
**First slice:** Add rollback to one optimistic mutation.
**Done when:** A failed mutation leaves the UI in the last confirmed state.
**Avoid:** a state library migration, global stores for local state, background sync of money.

### E9 · Mobile, PWA and desktop
`P1` · `M` · `Frontend/Ops` · `#area:platform`

**Outcome:** The phone, tablet and desktop install paths are tested on real devices and recover from failure.
**Build:**
- [ ] Safe areas, mobile navigation and touch targets.
- [ ] Safari and iOS storage limits.
- [ ] Real-device matrix.
- [ ] Desktop update and failed-update recovery.
- [ ] Crash and diagnostic capture, opt-in.
**First slice:** Add one real-device or Safari check to the release checklist.
**Done when:** Install, read, sync and restore work on one iPhone and one Android.
**Avoid:** a native app before PWA is stable, push notifications in MVP.

### E10 · Observability, diagnostics and support
`P1` · `M` · `Backend/Ops` · `#area:trust`

**Outcome:** A user can export a redacted diagnostic bundle and a maintainer can see the failing job.
**Build:**
- [ ] Health checks and startup probe.
- [ ] Local structured logs with redaction.
- [ ] Support bundle: version, connection state, job state, no secrets.
- [ ] Crash report, opt-in.
- [ ] Incident and support runbook.
**First slice:** Add a redacted support bundle for one failed sync.
**Done when:** A support bundle explains a failure without a screen share.
**Avoid:** third-party telemetry, cloud APM, user data in logs.

### E11 · Release, supply chain and updates
`P0` · `L` · `Ops` · `#area:trust`

**Outcome:** Every release is signed, reproducible, attested, documented and reversible.
**Build:**
- [ ] Signed tag, SBOM and provenance.
- [ ] Release notes and changelog.
- [ ] Rollback and failed-update recovery.
- [ ] Upgrade and downgrade tests.
- [ ] Checksums verified from a clean machine.
**First slice:** Add an upgrade test from the previous version.
**Done when:** A failed release can be rolled back with one documented step.
**Avoid:** auto-update without consent, unsigned artifacts, a human-held release secret.

### E12 · Docs, ADRs and developer experience
`P1` · `M` · `Docs` · `#documentation`

**Outcome:** A new contributor can run, test, debug and ship without asking the maintainer.
**Build:**
- [ ] ADRs for the major decisions.
- [ ] Architecture map and data flow.
- [ ] API and component docs.
- [ ] Runbooks and incident playbooks.
- [ ] Debugging and profiling guide.
**First slice:** Write one ADR for a decision that is already made.
**Done when:** A new contributor reaches a merged PR using only the docs.
**Avoid:** docs that duplicate code, a wiki that drifts, docs-only PRs with no review.

### E13 · UX polish, onboarding and error recovery
`P1` · `M` · `Product/Frontend` · `#area:trust`

**Outcome:** First run, empty states, errors, search, bulk actions and undo feel calm and recoverable.
**Build:**
- [ ] First-run checklist and demo data.
- [ ] Standard empty and error copy.
- [ ] Search, filter, bulk action and undo.
- [ ] Print and export views.
- [ ] Notification preferences and quiet hours.
**First slice:** Rewrite one error state with a recovery action.
**Done when:** A user can recover from a failed import without support.
**Avoid:** dark patterns, engagement loops, gamification.

### E14 · Accessibility and i18n
`P1` · `M` · `Frontend/QA` · `#area:a11y` `#area:i18n`

**Outcome:** WCAG 2.2 AA, keyboard, screen reader, 200% zoom, reduced motion, RTL and English parity.
**Build:**
- [ ] Keyboard path for every main flow.
- [ ] Screen reader labels and live regions.
- [ ] Contrast and 200% zoom.
- [ ] Reduced motion.
- [ ] RTL and pseudo-localization.
**First slice:** Add one keyboard and one screen-reader check to the P0 suite.
**Done when:** A keyboard-only user completes onboarding, import and budget.
**Avoid:** accessibility as a one-time audit, ARIA that lies.

### E15 · Import, export and interoperability
`P1` · `M` · `Data/QA` · `#area:import`

**Outcome:** Every file format has a parser, a fixture, a confidence state, an undo and an export.
**Build:**
- [ ] CSV, OFX, QIF, PDF and Excel coverage.
- [ ] Broker, pension and insurance imports.
- [ ] Full export and portable backup.
- [ ] Dedupe, confidence and undo.
- [ ] Parser fixture corpus.
**First slice:** Add a synthetic fixture and a parser test for one format.
**Done when:** A user can move data in and out without a cloud account.
**Avoid:** OCR for every PDF, AI for every file, a hosted converter.

### E16 · Architecture and local connector SDK
`P2` · `L` · `Architecture` · `#area:trust`

**Outcome:** Server, client, connectors and shared contracts have clear boundaries, and a community connector runs locally.
**Build:**
- [ ] Dependency direction and module boundaries.
- [ ] Shared types, Zod and OpenAPI as one contract.
- [ ] Feature flags and safe rollout.
- [ ] Local connector SDK and runner.
- [ ] Error taxonomy and retry semantics.
**First slice:** Document one boundary and add an import-boundary test.
**Done when:** A new connector can be added without touching the core.
**Avoid:** microservices, Kubernetes, a plugin marketplace, GraphQL.

---

## 5. Bugs and known risks

A bug is not closed because the code changed. It is closed when the reproduction is covered by a test, or the PR explains why a test is not possible.

| Severity | Example | First response | Fix target |
|---|---|---|---|
| P0 | Data loss, wrong money, secret leak, auth bypass | 24 hours | Immediate hotfix |
| P1 | A core flow is blocked, no workaround | 3 days | Next patch |
| P2 | Wrong result with a workaround | 14 days | Next minor |
| P3 | Cosmetic or rare | Next release | Backlog |

Every bug report uses `.github/ISSUE_TEMPLATE/bug_report.yml` and includes version, build, reproduction, expected, actual, data sensitivity and a screenshot with no real data.

Known risks and defect classes from the current quality audit:

| Risk | Severity | Why it matters | Action |
|---|---|---|---|
| Key file instead of OS keychain | P1 | A disk copy plus the key file decrypts secrets | E4 |
| Plaintext SQLite instead of SQLCipher | P1 | A disk copy exposes transactions | E4 |
| Scraper shares the server process | P1 | A compromised scraper can read the database | E4 |
| No external penetration test | P2 | No independent adversarial result | E4 |
| Visual baselines run only on Linux | P2 | A Windows font or layout bug can ship | E6, E11 |
| Component coverage is low | P2 | UI regressions escape unit tests | E6, E7 |
| Mutation tail is below target | P2 | Weak tests can miss a real defect | E6 |
| Nightly history is short | P2 | A flake can look green | E6 |
| Windows bind-mount performance is not the reference | P3 | A false performance number can mislead | E5 |
| Single-maintainer bypass | P3 | A review can be skipped | E12 |
| Scorecard can go stale | P3 | A green claim can be old | E12 |

---

## 6. What not to build

- Microservices, Kubernetes, a service mesh or a message broker.
- A cloud database, a hosted multi-tenant backend or a CDN dependency.
- Event sourcing, CQRS or a second source of truth.
- GraphQL or a second API layer.
- A native mobile app before PWA is stable.
- A plugin marketplace; only a local connector SDK.
- A third-party APM or telemetry that sends household data.
- Storybook as a required build dependency.
- A design-system rewrite before the current one is tested.
- A full ETL or data warehouse.
- Auto-update without consent.
- Any feature that needs a financial licence, an open banking API or a universal provider connection.

---

## 7. Release lanes

| Release | Engineering theme | Epics |
|---|---|---|
| v1.2 | Trust and foundation | E1, E2, E4, E6, E11 |
| v1.3 | Speed and daily use | E3, E5, E7, E8, E10, E14 |
| v1.4 | Platform and polish | E9, E12, E13, E15, E16 |

---

## 8. How to contribute

1. Pick an E epic and read its card.
2. Start with the "First slice", not the whole epic.
3. Add the test before or with the change.
4. Record the evidence: command, output, rows, duration, seed.
5. Update `docs/qa/scorecard.md` only with a measured value and a run.
6. Open one PR for one concern.

**Best engineering contribution:** a failing test with a clear reproduction, a fixture, a query profile, or a redacted diagnostic bundle. That is how a 10/10 MVP OP becomes real.

