# GitHub settings for a trustworthy main

Settings are part of the QA system. These are the required values; a change needs a PR that
updates this file.

## Branch protection for `main`

- Require a pull request before merging.
- Require approvals: 1 for ordinary changes, 2 for `src/proxy.ts`, `src/server/lib/security/**`,
  `src/server/remote-access/**`, `scripts/restore-drill.mjs`, `Dockerfile` and `.github/workflows/`.
- Dismiss stale approvals on a new commit.
- Require review from CODEOWNERS.
- Require conversation resolution.
- Require status checks (below) and require branches to be up to date before merging.
- Require linear history and signed commits.
- Restrict force pushes and deletions.
- Enable the merge queue for changes that touch tests or workflows.

## Required status checks

| Check | Workflow | Blocking on |
|---|---|---|
| `qa` | `ci.yml` | typegen, typecheck, lint, format, knip, OpenAPI drift, security gate, coverage |
| `windows` | `ci.yml` | unit tests on Windows |
| `e2e` | `ci.yml` | Playwright desktop and a11y |
| `codeql` | `codeql.yml` | JavaScript/TypeScript analysis |
| `dependency-review` | `dependency-review.yml` | new dependency risk |
| `restore-drill` | `ci.yml` | encrypted backup round-trip |

Nightly and weekly jobs are not required checks; they are release gates.

## Repository security

- Secret scanning and push protection: on.
- Private vulnerability reporting: on (see `SECURITY.md`).
- Dependabot security updates: on. Version updates: monthly, grouped.
- Actions: allow only the repositories in `.github/dependabot.yml` and GitHub-owned actions, and
  require pinned SHAs.
- Environments: `release` requires a maintainer approval and only accepts tags matching `v*`.
- Code owners: `.github/CODEOWNERS`.

## Labels

`area:*`, `type:test`, `good first test`, `security`, `flaky`, `needs-repro`, `breaking`,
`documentation`. A `good first test` issue names the file to touch and the assertion to add.
