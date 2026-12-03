# Release QA

A release is a commit that has passed every gate below on `main`, three nightly runs in a row, and
a signed tag. No gate is waived for a release; a gate that cannot run blocks it.

## Before tagging

- [ ] `npm run qa:all` is green on `main` and on the release commit.
- [ ] `npm run e2e:p0` is green for every journey in `docs/qa/p0-flows.md`, and `npm run e2e:rest`
      passes in all other projects, including `a11y`.
- [ ] `npm run visual` compares all 80 screenshots on the pinned Linux image with no unapproved
      diff.
- [ ] `npm run test:load` and `npm run check:perf` are green against the recorded baseline.
- [ ] `npm run qa:chaos` passes and `npm run check:flake` is under 1% from the nightly report.
- [ ] `npm run restore:drill` restores a fresh encrypted backup.
- [ ] ZAP baseline and API scan report no High; every Medium has an owner and an expiry.
- [ ] `docs/qa/security-findings.md` is complete: Dependabot, Code Scanning and Secret Scanning
      were exported by a maintainer, and every reachable High/Critical has a fix or a documented
      accepted risk with an owner, proof of unreachability and an expiry.
- [ ] `npm run security:gate` and `dependency-review` are green.
- [ ] `npm run sonar:scan`, `npm run sonar:issues` and `npm run sonar:gate` are green against the
      self-hosted server; `qa/reports/sonar/summary.md` shows 0 open findings and 0 hotspots to review.
- [ ] The install matrix is green (`qa/reports/install-*.json`) or the VM-only rows have a dated
      release-owner record.
- [ ] `npm run check:encoding` is green (no U+FFFD or mojibake in docs, messages or release notes).
- [ ] OpenAPI drift is clean (`npm run check:openapi`) and no breaking diff was merged without a
      version note.
- [ ] `docs/qa/scorecard.md` reflects the commit, with no unexplained red row.
- [ ] CHANGELOG has the user-visible changes and the migration notes.
- [ ] Three consecutive nightly runs are green and the flake rate is under 1%.

## Build

The `gate` job of `release.yml` runs on the tag before any installer is built:

1. `git merge-base --is-ancestor "$GITHUB_SHA" origin/main` proves the tag is on `main`.
2. `npm ci --ignore-scripts` from the lockfile on Node 24.
3. `npm run qa:all` and `npm run e2e` on the full tree, with the full route tier and the
   no-flaky-retry policy. `check:flake` writes the report even when the gate fails.
4. `npm run restore:drill` and `npm run security:gate`.
5. The `visual` job compares all 80 screenshots in `mcr.microsoft.com/playwright:v1.64.1-noble`.

Only then does the desktop matrix build:

1. `npm run typegen && npm run desktop:build` and verify the signature.
2. Collect and upload the installers.
3. A separate minimal `attest` job downloads those exact bytes and runs
   `actions/attest-build-provenance`; build code never holds `id-token: write`.
4. The publish job records checksums and generates the SBOM.

## Tag and publish

1. `git tag -s vX.Y.Z -m "vX.Y.Z"` and push the tag.
2. The release workflow refuses a tag that is not on `main`, builds, attests provenance and uploads
   the SBOM, checksums and installers. The `publish` job then waits for owner approval in the
   `release` environment, which only accepts `v*` tags and cannot be bypassed by admins. It never
   consumes an artifact produced by a pull request.
3. Verify the provenance and checksum from a clean machine before announcing.

## Rollback

- A bad release is rolled back by tag, not by editing the release in place.
- Keep the previous installer and the last good database backup for at least one release cycle.
- The database migration must be backward compatible for one version, or the release notes must
  say the rollback needs a backup restore.
- After a rollback, open a `needs-repro` issue with the failing gate and the log.
