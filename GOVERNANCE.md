# Governance

Penny is a small, local-first project. This document says who decides what, so a contributor
knows how a change lands.

## Roles

- **Owner:** holds the repository and release signing keys, and has the final say on scope, the
  threat model and a release.
- **Maintainers:** review and merge PRs, triage issues, own a QA area (see `docs/qa/scorecard.md`),
  and can approve a release.
- **Contributors:** anyone who opens an issue or PR.

## Decisions

- While the repository has one maintainer, the owner merges a PR when every required check is green,
  the branch is up to date, and there are no conflicts. No separate approval is required.
- When a second maintainer is added, a routine change needs one maintainer approval, and a change to
  auth, crypto, the proxy, the database schema, a migration, the threat model, the lockfile, a
  workflow or a dependency allowlist needs two approvals, one from a CODEOWNER.
- A disputed decision is discussed in an issue for at least seven days. If there is no consensus,
  the owner decides and records the reason in the issue.
- A gate in `docs/testing.md` is not waived. If a gate is wrong, fix the gate in a separate PR
  first.
- Security fixes may be merged with a shorter review window, but never without a regression test
  and a re-test after the fix.

## Auto-merge

Auto-merge is a maintainer tool, not a contributor feature. A contributor cannot enable it, and a
bot never does.

A maintainer enables auto-merge only after checking the diff and only when every required check is
green without a flaky retry, the branch is up to date, and the PR does not touch a sensitive path.
The sensitive paths are listed in `docs/qa/github-settings.md` and owned in `.github/CODEOWNERS`.
A sensitive change always needs a human review, even when every check is green. While there is one
maintainer, that review is the owner's; once a second maintainer exists, it needs a CODEOWNER
approval.

Dependabot may inherit auto-merge only for a non-sensitive dev dependency after CI. Never for the
scraper stack, auth, crypto or database code.

## Sensitive paths

CI cannot prove the absence of a backdoor. These paths therefore always need a human review:

- `.github/`, `security/`, the lockfile and `package.json`
- `Dockerfile`, `docker-compose.yml`, `scripts/service/`, `scripts/restore-drill.mjs`
- `src/server/db/migrations/`, `src/server/db/`, `src/proxy.ts`
- `src/server/lib/{user-access,encryption,app-lock,portable-backup}.ts`,
  `src/server/remote-access/`, `src/lib/money*`, `src/lib/import/`
- test and build config: `playwright.config.ts`, `vitest*.config.ts`, `stryker.conf.json`

## Removing a maintainer

A maintainer who is inactive for six months, or who ignores the review and auto-merge rules above,
is removed by the owner after a private notice and a two-week response window. Access is revoked in
the same change that updates this file.

## Disagreement and escalation

A disagreement runs in the issue or PR for at least seven days. The owner decides if there is no
consensus and records the reason. A security disagreement follows `SECURITY.md`, not this section.

## Becoming a maintainer

A contributor who has landed several substantial changes, reviewed others' work and shown care with
private data can be nominated by a maintainer. The owner confirms the nomination.

## Releases

See `docs/qa/release.md`. Only the owner signs a release tag.
