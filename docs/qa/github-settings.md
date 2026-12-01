# GitHub settings for a trustworthy main

Settings are part of the QA system. These are the required values; a change needs a PR that
updates this file.

## Branch protection for `main`

- Require a pull request before merging.
- Require approvals: 1 for ordinary changes, 2 for `src/proxy.ts`, `src/server/lib/security/**`,
  `src/server/remote-access/**`, `scripts/restore-drill.mjs`, `Dockerfile`, `.github/`, the
  lockfile and a migration.
- Dismiss stale approvals on a new commit.
- Require review from CODEOWNERS.
- Require conversation resolution.
- Require status checks (below) and require branches to be up to date before merging.
- Require linear history and signed commits.
- Restrict force pushes and deletions. No bypass, including for administrators.
- **Merge queue: off in phase 1.** A required check that does not handle `merge_group` would block
  the queue. Branches-up-to-date and required checks are the control until every workflow supports
  `merge_group` and a trial run passes.

## Required status checks

| Check (job name) | Workflow | Blocking on |
|---|---|---|
| `test` | `ci.yml` | typegen, typecheck, lint, format, knip, OpenAPI drift and break, test focus, security gate, coverage, restore drill, bench |
| `test-windows` | `ci.yml` | unit tests on Windows |
| `e2e` | `ci.yml` | Playwright P0, the rest of the suite, desktop and a11y |
| `build` | `ci.yml` | production build |
| `analyze` | `codeql.yml` | JavaScript/TypeScript analysis |
| `trivy` | `ci.yml` | filesystem, secret and misconfiguration scan |
| `zizmor` | `ci.yml` | workflow linter |
| `dependencies` | `ci.yml` | allowlist, signatures and audit gate |
| `dependency-review` | `dependency-review.yml` | new dependency risk |

Do not require `trivy-image`; it runs on `main` only. `restore-drill` is a step inside `test`, not a
separate check. Nightly and weekly jobs (`qa-nightly`, `mutation`, `security-dynamic`) are release
gates, not required checks.

Before marking CodeQL or `dependency-review` required, open a real fork PR and confirm both run with
the fork's restricted token. If either is skipped on forks, leave it advisory until that is fixed.

## Repository security

- Secret scanning and push protection: on.
- Private vulnerability reporting: on (see `SECURITY.md`).
- Dependabot security updates: on. Version updates: monthly, grouped, with the cooldown in
  `.github/dependabot.yml`.
- Actions: default `GITHUB_TOKEN` is read-only. Allow only GitHub-owned and verified actions, and
  require a full-length SHA. No self-hosted runners.
- Actions policy: require approval for all outside collaborators; do not allow GitHub Actions to
  create or approve pull requests.
- Environments: `release` requires a maintainer approval and only accepts tags matching `v*`.
- Code owners: `.github/CODEOWNERS`.
- Tag ruleset `v*`: only maintainers may create a tag; signed tags only.
- Auto-merge: enabled, squash only, delete the head branch. A maintainer enables it after review;
  a contributor cannot.

## Auto-merge

Auto-merge is not a contributor feature and is never enabled by a bot. A maintainer enables it only
when all of these hold:

- every required check is green and no check passed only on a retry;
- the branch is up to date with `main`;
- the PR does not touch `/.github/`, `package.json`, `package-lock.json`, `security/`, `Dockerfile`,
  `docker-compose.yml`, `src/server/db/migrations/`, `src/proxy.ts`,
  `src/server/lib/{user-access,encryption,app-lock,portable-backup}.ts`,
  `src/server/remote-access/`, `scripts/service/`, `scripts/restore-drill.mjs`, or a test config;
- there is no new dependency and no lockfile change;
- no test was deleted, skipped or focused without a quarantine issue;
- the P0 E2E suite is green.

A sensitive path always needs a human CODEOWNER review, even when every check is green. Dependabot
may inherit auto-merge only for a non-sensitive dev dependency after CI; never for the scraper
stack, auth, crypto or database code.

## Labels

`area:*`, `type:test`, `good first test`, `security`, `flaky`, `needs-repro`, `breaking`,
`automerge`, `deps`, `documentation`. A `good first test` issue names the file to touch and the
assertion to add. A `flaky` issue names the owning spec, the first failing run and the quarantine
expiry.

## Quarterly review

Once a quarter a maintainer compares these settings with the live repository and records the date
and any difference in the QA scorecard. Settings drift is a finding, not a documentation edit.
