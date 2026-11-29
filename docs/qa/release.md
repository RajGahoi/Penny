# Release QA

A release is a commit that has passed every gate below on `main`, three nightly runs in a row, and
a signed tag. No gate is waived for a release; a gate that cannot run blocks it.

## Before tagging

- [ ] `npm run qa:all` is green on `main` and on the release commit.
- [ ] `npm run e2e` is green in all projects, including `a11y`.
- [ ] `npm run test:load` and `npm run check:perf` are green against the recorded baseline.
- [ ] `npm run restore:drill` restores a fresh encrypted backup.
- [ ] ZAP baseline and API scan report no High; every Medium has an owner and an expiry.
- [ ] `npm run security:gate` and `dependency-review` are green.
- [ ] OpenAPI drift is clean (`npm run check:openapi`) and no breaking diff was merged without a
      version note.
- [ ] `docs/qa/scorecard.md` reflects the commit, with no unexplained red row.
- [ ] CHANGELOG has the user-visible changes and the migration notes.
- [ ] Three consecutive nightly runs are green and the flake rate is under 1%.

## Build

1. `npm ci` from the lockfile on the same Node major as `package.json` (`>=22`).
2. `npm run typegen && npm run build`.
3. `npm run test:coverage` on the built tree.
4. Generate the SBOM (`npm sbom --sbom-format=cyclonedx`) and attach it to the release.
5. Build the desktop installer with `npm run desktop:build` and verify the signature.
6. Record checksums for every artifact (`sha256sum`).

## Tag and publish

1. `git tag -s vX.Y.Z -m "vX.Y.Z"` and push the tag.
2. The release workflow builds, attests provenance (`actions/attest-build-provenance`) and uploads
   the SBOM, checksums and installers.
3. Verify the provenance and checksum from a clean machine before announcing.

## Rollback

- A bad release is rolled back by tag, not by editing the release in place.
- Keep the previous installer and the last good database backup for at least one release cycle.
- The database migration must be backward compatible for one version, or the release notes must
  say the rollback needs a backup restore.
- After a rollback, open a `needs-repro` issue with the failing gate and the log.
