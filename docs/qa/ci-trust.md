# CI trust model for a public repository

CI is a guard against accidents and known classes of attack. It cannot prove that a change is free
of malicious code. This document says what CI does prove, what it deliberately does not, and which
human decision remains.

## Threats and controls

| Threat | Control in this repository |
|---|---|
| Pull-request code reads secrets | PR workflows receive no secrets; a fork token is read-only; `permissions: contents: read` on every PR workflow; `persist-credentials: false`. The SonarQube job skips a fork PR because it needs `SONAR_TOKEN`; push to `main` and the nightly scan the merged code. |
| `pull_request_target` or `workflow_run` reaches secrets | Neither trigger is used; zizmor fails an unpinned action or excessive permission |
| Installing a dependency runs code | `npm ci --ignore-scripts`, `.npmrc` with `ignore-scripts=true`, the `allowScripts` map in `package.json` |
| A malicious dependency release | Reviewed allowlist and signatures (`security:deps`, `security:signatures`), audit gate, `dependency-review`, Dependabot cooldown, exact pins for the scraper stack |
| A PR edits a workflow to gain power | CODEOWNERS marks `/.github/`, `.github/workflows/` and test configs; the owner reviews them while sole maintainer; a CODEOWNER approval is required after a second maintainer exists; actions are pinned to SHAs |
| A malicious artifact is published | A release is built only from a tag on `main`; the release job does not consume PR artifacts; checksums are signed |
| A runner is abused | `timeout-minutes`, concurrency groups, no self-hosted runners, outside-collaborator approval |
| Tests are weakened | `check:test-focus` refuses `.only` and unexplained `.skip`/`.todo`; mutation ratchet; component coverage floor; CODEOWNERS marks test configs for owner review |
| An unauthorised merge | Branch ruleset with required checks, up-to-date branch and linear history; auto-merge is a maintainer action, never a contributor action. CODEOWNERS approval is required after a second maintainer exists |

## What a PR workflow may touch

- Checkout (read-only), Node, npm cache, the repository's own test data and a generated build.
- No repository secrets, no write token, no release environment, no signing key.
- The dynamic security scan (ZAP) runs on a schedule, not on a pull request.

## Auto-merge

Auto-merge is enabled for maintainers only. It is not a contributor feature:

1. A maintainer checks the diff and enables auto-merge.
2. Every required check must be green with no flaky retry.
3. The branch must be up to date and the PR must not touch a sensitive path (see
   `GOVERNANCE.md` and `.github/CODEOWNERS`).
4. A sensitive path always needs a human review. While there is one maintainer, that review is the
   owner's; once a second maintainer exists, it needs a CODEOWNER approval.

A Dependabot PR may inherit auto-merge only for a non-sensitive dev dependency, and only after CI.
Never for the scraper stack, auth, crypto or database code.

## What is still not proven

- **A malicious change that passes tests and review can still merge.** The last control is a human
  review of the sensitive paths, not CI.
- **A fork PR may have restricted check permissions.** CodeQL (`analyze`) is required and ran on
  real fork PRs on 2026-12-03. `dependency-review` also ran but stays advisory to keep required
  checks small.
- **Flaky tests exist.** Nightly uses `failOnFlakyTests`; a flake is quarantined with an issue, never
  hidden by a retry.
- **Merge queue is not part of phase 1.** `merge_group` must be supported by every required check
  before it can be enabled; branches-up-to-date is the current control.
- **CI supply chain.** An action pinned to a SHA is better than a tag, but it is still third-party
  code; the allowlist of actions and the quarterly settings review are manual controls.

The honest summary: CI limits who can merge, with which permission, and after which evidence. It
does not prove the absence of a backdoor.
