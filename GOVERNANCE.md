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

- A routine change is decided in its PR by one maintainer approval.
- A change to auth, crypto, the proxy, the database schema, a migration, the threat model or a
  dependency allowlist needs two approvals, one from a CODEOWNER.
- A disputed decision is discussed in an issue for at least seven days. If there is no consensus,
  the owner decides and records the reason in the issue.
- A gate in `docs/testing.md` is not waived. If a gate is wrong, fix the gate in a separate PR
  first.
- Security fixes may be merged with a shorter review window, but never without a regression test
  and a re-test after the fix.

## Becoming a maintainer

A contributor who has landed several substantial changes, reviewed others' work and shown care with
private data can be nominated by a maintainer. The owner confirms the nomination.

## Releases

See `docs/qa/release.md`. Only the owner signs a release tag.
