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
- Restrict force pushes and deletions. No bypass for contributors; the sole maintainer has a
  documented bypass until a second maintainer exists (below).
- **Merge queue: off in phase 1.** A required check that does not handle `merge_group` would block
  the queue. Branches-up-to-date and required checks are the control until every workflow supports
  `merge_group` and a trial run passes.

### Applied 2026-12-01: `main-protection`

The active repository ruleset on `refs/heads/main` is `main-protection` (id 27269280). It requires
one approval, CODEOWNERS, stale-review dismissal, last-push approval, conversation resolution,
linear history, signed commits, up-to-date status checks and blocks deletion/force pushes. The
classic protection remains as a second layer with the same eight check contexts.

GitHub rulesets cannot vary the approval count by file path. The two-approval rule for sensitive
paths above is therefore enforced by CODEOWNERS review plus maintainer discipline, not by the
ruleset; a path-scoped check or reviewer bot is the code-backed follow-up.

### Sole-maintainer exception

The repository currently has one collaborator. Requiring one approval and CODEOWNERS with no
bypass would deadlock every pull request, including the owner's. Until a second maintainer is added,
`main-protection` gives the owner (`Sergey-Bar`, id 96623463) a **pull-request-only** bypass:
direct pushes and force pushes are still blocked, but the owner can merge a PR without a second
person approving it. Every other author needs a CODEOWNER approval. Remove the bypass and enable
classic `enforce_admins` as soon as a second maintainer exists. This is a recorded deviation, not a
silent policy change.

`visual` is not a required check yet: the workflow and its 80 Linux baselines must land on `main`
first. Add it to the ruleset in the same follow-up that merges this change. `dependency-review`
stays advisory until a real fork PR proves it runs with the fork's restricted token.

Recorded deviation, 2026-12-02 (H-08): owner **Maintainer**; `visual` required and
`dependency-review` required remain pending a merged baseline and a real fork PR; the `release`
environment is configured but `release.yml` does not reference it yet; the sole-maintainer bypass
stays until a second maintainer exists. The release gate treats these as open findings in
`docs/qa/security-findings.md`, not as tacit approval.

## Required status checks

| Check (job name)    | Workflow                | Blocking on                                                                                                                |
| ------------------- | ----------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `test`              | `ci.yml`                | typegen, typecheck, lint, format, knip, OpenAPI drift and break, test focus, security gate, coverage, restore drill, bench |
| `test-windows`      | `ci.yml`                | unit tests on Windows                                                                                                      |
| `e2e`               | `ci.yml`                | Playwright P0, the rest of the suite, desktop and a11y                                                                     |
| `visual`            | `ci.yml`                | 80 screenshots compared in the pinned Playwright Linux image                                                               |
| `build`             | `ci.yml`                | production build                                                                                                           |
| `analyze`           | `codeql.yml`            | JavaScript/TypeScript analysis                                                                                             |
| `trivy`             | `ci.yml`                | filesystem, secret and misconfiguration scan                                                                               |
| `zizmor`            | `ci.yml`                | workflow linter                                                                                                            |
| `dependencies`      | `ci.yml`                | allowlist, signatures and audit gate                                                                                       |
| `dependency-review` | `dependency-review.yml` | new dependency risk                                                                                                        |

Do not require `trivy-image`; it runs on `main` only. `restore-drill` is a step inside `test`, not a
separate check. Nightly and weekly jobs (`qa-nightly`, `mutation`, `security-dynamic`) are release
gates, not required checks. The nightly `check:flake` report is evidence for the flaky issue, not a
required PR check.

Before marking CodeQL or `dependency-review` required, open a real fork PR and confirm both run with
the fork's restricted token. If either is skipped on forks, leave it advisory until that is fixed.
Mark `visual` required only after the first reviewed Linux baselines are committed; until then the
job has no reference image to compare.

## Repository security

- Secret scanning and push protection: **on** (applied 2026-12-01). Non-provider patterns and
  validity checks are not available on this public repository through the API; both remain
  `disabled` and must be rechecked after a GitHub plan change.
- Private vulnerability reporting: **on** (confirmed 2026-12-01, see `SECURITY.md`).
- Dependabot security updates: **on**. Version updates: monthly, grouped, with the cooldown in
  `.github/dependabot.yml`.
- Actions: default `GITHUB_TOKEN` is read-only. **Applied 2026-12-01:** `allowed_actions=selected`
  with GitHub-owned, verified and four reviewed third-party patterns (`aquasecurity/trivy-action`,
  `zizmorcore/zizmor-action`, `zaproxy/action-baseline`, `zaproxy/action-api-scan`);
  `sha_pinning_required=true`. No self-hosted runners.
- Actions policy: **applied 2026-12-01**, fork PR workflows from all external contributors require
  approval; GitHub Actions cannot create or approve pull requests.
- Environments: `release` requires a maintainer approval and only accepts tags matching `v*`
  (open gap: the release workflow does not use an environment yet).
- Code owners: `.github/CODEOWNERS`.
- Tag ruleset `release-tags` (id 28471611): creation, update, deletion and force-update of
  `v*.*.*` are limited to the bypassing owner. Signed tags are the policy; GitHub rulesets cannot
  require tag signatures alone.
- Auto-merge: **on**, squash only, delete the head branch. Merge commits and rebase merges are
  disabled at repository level; linear history and squash-only releases are the policy. A maintainer
  enables auto-merge after review; a contributor cannot.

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

Every public issue form (`bug_report`, `bank_sync`, `feature_request`, `question`) applies
`needs-triage`, so the queue is one filter: `is:issue is:open label:needs-triage`. Triage removes it
after the issue is accepted, or closes the issue with `duplicate`, `invalid` or `wontfix`. Missing
information gets `needs-repro`; the issue stays open but is not planned until the reporter replies.

| Label                           | Meaning                                                                 |
| ------------------------------- | ----------------------------------------------------------------------- |
| `needs-triage`                  | No maintainer has reviewed it yet.                                      |
| `type:bug`                      | Confirmed defect.                                                       |
| `type:feature`                  | Accepted feature request.                                               |
| `question`                      | Usage or setup question.                                                |
| `documentation`                 | Documentation-only change.                                              |
| `area:connections`              | Bank, card, pension or import connection.                               |
| `roadmap`                       | Planning queue for the Penny Roadmap project.                           |
| `type:epic`, `type:task`        | Roadmap parent and child issues.                                        |
| `needs-repro`                   | Waiting for a minimal reproduction or missing environment details.      |
| `good first test`, `type:test`  | A test-gap issue. It names the file and the assertion to add.           |
| `flaky`                         | A quarantined test. It names the spec, the failing run and the expiry.  |
| `security`                      | Internal security tracking. Public issues never contain the details.    |
| `breaking`, `deps`, `automerge` | Release and maintenance work owned by a maintainer.                     |

The full type, area, size, priority and difficulty table is in
`docs/roadmap/ISSUE-PROJECTS.md`. A dropdown in a form records the answer; the maintainer applies
the matching label after triage.

Public forms use `type:bug` or `type:feature`; a bank sync issue also adds `area:connections`. The
Hebrew issue title prefix (`[באג]`, `[בקשה]`, `[סנכרון]`, `[שאלה]`) makes the queue readable before
any label is applied. Roadmap epics and tasks use `[אפיק]` and `[משימה]` and the `roadmap` project.

## Quarterly review

Once a quarter a maintainer compares these settings with the live repository and records the date
and any difference in the QA scorecard. Settings drift is a finding, not a documentation edit.
