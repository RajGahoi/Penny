# Security findings register - v1.1.1

One row per finding, from every source. A finding may be fixed, mitigated or accepted, but never
silently suppressed in `.trivyignore`, `security/zap/rules.tsv`, an npm audit flag or a GitHub
alert. An accepted risk needs an owner, expiry, evidence that the path is not reachable in the
product, and a re-test command.

Last reviewed: 2026-12-02.

## Export before the release gate

Exported on 2026-12-02 with the maintainer token (`gh auth status`: account `Sergey-Bar`). A fresh
export is still required on the release commit; the result is recorded below.

```bash
gh api repos/Sergey-Bar/Penny/dependabot/alerts?state=open
gh api repos/Sergey-Bar/Penny/code-scanning/alerts?state=open
gh api repos/Sergey-Bar/Penny/secret-scanning/alerts?state=open
npm audit --json
npm run security:outdated
npm run security:audit
npm run security:gate
```

Never commit a raw Secret Scanning or alert export that contains a secret. Store a filtered summary
in `qa/reports/` (ignored) or reference the GitHub URL.

## Register

| Source                    | Alert id                                                  | Severity | Package / path                                                                                                 | Reachable in product                                                                 | Evidence / re-test                                                                                                  | Decision           | Owner          | Expiry     |
| ------------------------- | --------------------------------------------------------- | -------- | -------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------- | ------------------ | -------------- | ---------- |
| npm audit (prod)          | GHSA-jmr9-qjv8-65gv                                       | High     | `extract-zip@2.0.1` via `@puppeteer/browsers@2.13.2` -> `puppeteer@24.43.1` -> both scraper libraries            | No: Penny never downloads a browser (`PUPPETEER_SKIP_DOWNLOAD`, system Chromium)      | `npm audit --omit=dev`, `npm ls extract-zip --all`; remove when both scrapers accept Puppeteer 25                   | Accept (documented) | Security owner | 2027-03-01 |
| npm audit (prod)          | GHSA-7pqw-9j4j-h8q3                                       | High     | `extract-zip@2.0.1`, same path                                                                                 | No, same path                                                                        | Same as above                                                                                                       | Accept (documented) | Security owner | 2027-03-01 |
| Trivy image               | CVE-2026-19693                                            | High     | `extract-zip@2.0.1`, same path                                                                                 | No, same path                                                                        | `.trivyignore` entry names this file and the package; re-run `trivy-image` on the release commit                     | Accept (documented) | Security owner | 2027-03-01 |
| Trivy image               | CVE-2026-56876                                            | High     | `extract-zip@2.0.1`, same path                                                                                 | No, same path                                                                        | Same as above                                                                                                       | Accept (documented) | Security owner | 2027-03-01 |
| npm audit (dev)           | minimatch advisory range `7.0.0 - 11.0.7`                 | Moderate | `minimatch@3.1.5/5.1.9/9.0.9/10.2.6/11.0.9` through `electron-builder`, `@stryker-mutator/*`, `@electron/universal` | No: build, packaging and mutation tools only; never shipped to a user                 | `npm audit`, `npm ls minimatch --all`                                                                               | Accept (documented) | Build owner    | 2027-03-01 |
| npm audit (dev)           | node-tar advisory set                                     | High     | `tar@7.5.23` via `electron-builder`/`app-builder-lib` and `@electron/rebuild` -> `node-gyp`                    | No: packaging and native rebuild only, on a maintainer machine or CI                  | `npm audit`, `npm ls tar --all`                                                                                     | Accept (documented) | Build owner    | 2027-03-01 |
| Trivy image               | full scan: 139 HIGH/CRITICAL (135 High, 4 Critical) + 4 node High | High/Critical | Runtime image | No fix exists yet for the remaining findings | `trivy image --ignore-unfixed` returns **0** after the Dockerfile upgrades `libcups2` and `zlib1g`; all remaining are `will_not_fix`/`fix_deferred` | Accept (documented) | Ops owner | 2027-03-01 |
| ZAP baseline              | 10044, 10049, 10055, 90004, 2, 100001                    | Medium   | Local scan target                                                                                              | Expected behaviour, each documented in `docs/qa/scorecard.md`                        | 2026-12-02 Docker run: 0 FAIL / 0 WARN / 67 PASS, 10049 IGNORE; the `-c` misuse was fixed to `-configfile`         | Closed             | Security owner | 2027-03-01 |
| ZAP API (safe baseline)   | no findings                                               | -        | OpenAPI surface                                                                                                | -                                                                                    | 2026-12-02 Docker run with `-S`: 0 FAIL / 0 WARN / 120 PASS; active scan remains out of scope for v1.1.1             | Closed             | Security owner | -          |
| ZAP active scan           | not scheduled in v1.1.1                                   | Medium   | Web surface                                                                                                    | Unknown until run                                                                    | `security-dynamic.yml` API job now uses `-S`; schedule an active scan before the next major                          | Accept (documented) | Security owner | 2027-03-01 |
| GitHub Dependabot         | 18 open alerts, all `tar`/`minimatch`                     | High/Med | `package-lock.json`, dependency scope **development**                                                          | No: build/packaging tools only, never shipped to a user                              | See the exported table below; re-export on the release commit                                                       | Accept (documented) | Build owner    | 2027-03-01 |
| GitHub Code Scanning      | 0 open alerts                                            | -        | CodeQL                                                                                                         | -                                                                                    | `gh api --paginate repos/Sergey-Bar/Penny/code-scanning/alerts?state=open` returned `[[]]` on 2026-12-02              | Closed             | Maintainer     | -          |
| GitHub Secret Scanning    | 0 open alerts                                            | -        | Secrets                                                                                                        | -                                                                                    | `gh api --paginate repos/Sergey-Bar/Penny/secret-scanning/alerts?state=open` returned `[[]]` on 2026-12-02            | Closed             | Maintainer     | -          |
| ASVS L2                   | OS keychain / SQLCipher / process isolation               | High     | `data/.encryption-key`, `data/penny.db`, scraper process                                                       | Yes: disk-read attacker, compromised scraper package                                 | `docs/qa/asvs-l2.md`; separate hardening epic, not a v1.1.1 code change                                             | Defer to epic      | Security owner | 2027-06-01 |
| ASVS L2                   | external penetration test                                 | Medium   | Whole app                                                                                                      | Unknown until run                                                                    | `docs/qa/asvs-l2.md` gap list                                                                                       | Open               | Maintainer     | 2027-03-01 |
| Supply chain              | scrapers share the server process                         | High     | `src/server/scrapers/*`, `src/server/pension/*`                                                                | Yes, by design today                                                                 | `SECURITY.md` "Dependency hygiene"; process/container isolation is a separate epic                                  | Accept (documented) | Security owner | 2027-06-01 |
| GitHub settings           | `visual` / `dependency-review` not required, release env unused, sole-maintainer bypass | Medium | `.github/workflows/*`, repository rulesets                                                      | No runtime impact                                                                    | `docs/qa/github-settings.md`; record the deviation date and owner                                                   | Accept (documented) | Maintainer     | 2027-03-01 |
| Documentation             | Puppeteer 24 vs 25 contradiction                          | Low      | `SECURITY.md` vs `package.json`/lockfile                                                                       | No                                                                                   | Direct `puppeteer` is 25.17.0; both scraper libraries pin `puppeteer@^24`, so 24.43.1 stays nested. Wording corrected. | Fixed              | Docs owner     | -          |
| Documentation             | extract-zip "6 advisories" vs two CVEs                    | Low      | `SECURITY.md`, `.trivyignore`                                                                                  | No                                                                                   | npm reports two advisories that fan out to six package-level highs; Trivy names two CVEs. One table now explains both. | Fixed              | Docs owner     | -          |

## Trivy image export (2026-12-02)

`docker build` the `penny:1.1.1` image, then
`trivy image --scanners vuln --severity HIGH,CRITICAL --ignore-unfixed penny:1.1.1`.

The unfiltered scan reports **139 findings (135 High, 4 Critical)** in the Debian runtime and
**4 High** in the production `node_modules`. The CI gate ignores unfixed findings; after the
Dockerfile's `apt-get upgrade` plus an explicit upgrade of `libcups2` and `zlib1g`, the
`--ignore-unfixed` scan is **0**. The four Critical findings are all unfixed upstream:

| CVE            | Package        | Status       | Why accepted                                                      |
| -------------- | -------------- | ------------ | ----------------------------------------------------------------- |
| CVE-2026-58016 | libglib2.0-0   | fix_deferred | No Debian fix; only reachable through Chromium's GTK/D-Bus stack  |
| CVE-2025-7458  | libsqlite3-0   | affected     | No fixed Debian 12 package; the app uses the bundled better-sqlite3 |
| CVE-2026-6653  | libxml2        | fix_deferred | No Debian fix; Chromium XML parsing only                           |
| CVE-2023-45853 | zlib1g         | will_not_fix | Upstream considers the zip path out of scope; no fixed package     |

Re-run the scan on the release commit; if a fixed version appears, remove the acceptance rather
than extending the expiry.

## GitHub Dependabot export (2026-12-02)

`gh api --paginate "repos/Sergey-Bar/Penny/dependabot/alerts?state=open&per_page=100"` returned
18 open alerts. Every one is in dependency scope **development** (`electron-builder` /
`@electron/rebuild` -> `node-gyp`), not the shipped runtime. They cannot be fixed without forcing
`tar@8`/`minimatch@11` into tools that declare `tar@^7.5.7`; the accepted-risk row above covers
that decision. Re-export on the release commit.

| Alert | GHSA           | Severity | Package  | Vulnerable range          | First patch |
| ----- | -------------- | -------- | -------- | ------------------------- | ----------- |
| 27    | GHSA-wpwg-r92p-fjjh | High | tar | `< 8.0.0` | 8.0.0 |
| 26    | GHSA-rgjp-p5j7-w36x | High | tar | `>= 7.5.0, < 8.0.0` | 8.0.0 |
| 25    | GHSA-qv2w-fc3h-pm27 | High | tar | `< 8.0.0` | 8.0.0 |
| 24    | GHSA-p96f-8xj2-g85p | Medium | tar | `>= 7.0.0, < 8.0.0` | 8.0.0 |
| 23    | GHSA-mpg7-vg3p-wc3m | High | tar | `< 8.0.0` | 8.0.0 |
| 22    | GHSA-ffhw-4r4q-5cwv | High | tar | `< 8.0.0` | 8.0.0 |
| 21    | GHSA-7c32-79xj-j3jp | High | tar | `< 8.0.2` | 8.0.2 |
| 19    | GHSA-ph3c-p786-j4rp | High | tar | `>= 7.0.0, < 7.5.24` | 7.5.24 |
| 18    | GHSA-mhqm-9wj8-w7r4 | High | tar | `< 8.0.0` | 8.0.0 |
| 17    | GHSA-jmj2-9c5q-vw73 | High | tar | `>= 7.5.5, < 8.0.0` | 8.0.0 |
| 16    | GHSA-hqgx-p3r3-2cfg | High | tar | `< 8.0.0` | 8.0.0 |
| 15    | GHSA-gvrf-jx37-rjv5 | High | tar | `< 8.0.0` | 8.0.0 |
| 14    | GHSA-6wwr-g865-f46r | High | tar | `>= 7.5.22, < 8.0.0` | 8.0.0 |
| 13    | GHSA-4pf9-5fpx-xmr6 | High | tar | `>= 7.5.5, < 8.0.0` | 8.0.0 |
| 12    | GHSA-3wwj-8j6r-q339 | High | tar | `>= 7.5.5, < 8.0.0` | 8.0.0 |
| 11    | GHSA-98v3-7xjr-fg83 | High | tar | `>= 7.5.22, < 8.0.0` | 8.0.0 |
| 10    | GHSA-c859-jr93-m5j4 | Medium | minimatch | `>= 7.4.0, <= 11.0.7` | 11.0.8 |
| 9     | GHSA-25mm-r35j-6hgm | High | tar | `>= 7.5.22, < 8.0.0` | 8.0.0 |

## Gate rules

- Any reachable High/Critical without a fix blocks the release.
- An accepted High/Critical needs an owner, a reason, proof the path is not reachable and an expiry.
- A secret-scanning alert blocks the release even if the secret looks stale.
- Deleting an entry from `.trivyignore` requires the dependency to be gone or the CVE fixed, not a
  green build.
