# QA test matrix

One page, one owner per risk. A row is green only when the automated evidence runs on `main` or in a
scheduled workflow; a manual charter is a named scenario, not "some testing".

| Role | Risk | Automated evidence | Manual charter | Owner | Cadence | Gate | Known gap |
|---|---|---|---|---|---|---|---|
| Manual / exploratory | A flow nobody scripted breaks | none | New-install and monthly close review | Maintainers | Per release | Release checklist | Charters are not tracked in an issue yet |
| Automation | A gate silently disappears | `check:test-focus`, workflow review, zizmor | Read the workflow diff | Maintainer | Every PR | `test` | Branch protection is a repository setting, not code |
| Functional | Money math is wrong | `tests/money*`, `*-calculator*`, `tests/calculators.test.ts` | Spot-check one calculator per release | Money owner | Every PR | `test` | Browser-only calculator paths are not all unit-tested |
| API / contract | A client breaks against a route | `tests/api-contract.test.ts`, `response-contract.test.ts`, `route-manifest`, `openapi`, `check:openapi:break` | Read the OpenAPI diff | API owner | Every PR | `test` | Breaking gate needs a base document, so it is PR-only |
| Validation | Bad input reaches the database | `tests/import-*`, `tests/security/injection`, Zod fuzz | Paste one malformed statement per release | Import owner | Every PR | `test` | Excel edge cases depend on the fixture corpus |
| Data integrity | Summaries and rows disagree | `tests/data-reconciliation.test.ts`, `tests/integrity.test.ts` | Restore a backup and compare totals | Data owner | Every PR | `test` | Reconciliation covers the core tables, not every new view |
| Performance / load | A page times out at 36k rows | `qa-nightly` seed + load + soak + `check:perf` | Run `bench:backend` before a migration | Backend owner | Nightly | Nightly, release | Baseline endpoints are filled from a reference run |
| Security / pentest | A control regresses | `tests/security/**`, fuzz, CodeQL, Trivy, ZAP, dependency review | OWASP WSTG playbook | Security owner | Every PR / nightly | `test`, `codeql`, `trivy`, `dependency-review` | No external penetration test |
| UI | A screen renders a framework error | `e2e/routes.spec.ts` Tier B (PR) and Tier A (nightly) | Open the five main areas on a phone | UI owner | Every PR / nightly | `e2e` | Tier A discovers static pages only |
| UX | A task needs a support ticket | P0 E2E flows, component tests | Onboarding without an account | UX owner | Every PR / release | `e2e` | No usability panel |
| Accessibility | A keyboard or screen-reader block | `e2e/a11y.spec.ts` 12 routes light/dark, axe in component tests | Keyboard + screen reader charter | A11y owner | Every PR / release | `e2e` | Colour contrast is token-tested, not axe-tested |
| Mobile / desktop / PWA | The phone layout breaks | Playwright `mobile` project, manifest/offline E2E | Install on one real phone | UI owner | Every PR / release | `e2e` | No Safari or real-device matrix |
| i18n / RTL | English or Hebrew copy breaks | `tests/i18n.test.ts`, English-page E2E | Read both locales on a release | Copy owner | Every PR / release | `test`, `e2e` | No pseudo-localization |
| Reliability / ops | A backup cannot restore | `restore:drill`, `tests/resilience`, `tests/restore-safety` | Restore on a second machine | Ops owner | Every PR / nightly | `test`, `restore-drill` | No chaos job yet |
| Release | A tag ships an untested commit | `release.yml` gate: `qa:all`, E2E, restore, security, tag-on-main, provenance | Verify checksums from a clean machine | Release owner | Every tag | `gate`, `publish` | The release key remains a human-held secret |

## Cadence

- **PR fast gate:** `test`, `test-windows`, `e2e` (P0 then the rest), `build`, `codeql`, `trivy`,
  `zizmor`, `dependencies`, `dependency-review`.
- **Nightly deep gate:** full route sweep, `failOnFlakyTests`, deep fuzz, restore, load, soak,
  performance comparison.
- **Weekly:** mutation (ratchet), CodeQL scheduled queries, Dependabot review.
- **Release:** the full local gate, E2E, restore, security, signed tag and provenance.
