# Releasing

The full checklist is `docs/qa/release.md` and `docs/qa/checklists/release-qa.md`.

Short version:

1. Confirm the release commit is green on `test`, `test-windows`, `e2e`, `build`, `analyze`,
   `trivy`, `zizmor`, `dependencies` and `dependency-review`.
2. Confirm three consecutive green nightly runs and a flake rate under 1%.
3. Run `npm run qa:all`, `npm run e2e`, `npm run test:load`, `npm run check:perf` and
   `npm run restore:drill` on the release commit.
4. Update `CHANGELOG.md` with user-visible changes and migration notes.
5. Build the desktop installer and the Docker image; record checksums and generate the SBOM.
6. Tag with `git tag -s vX.Y.Z`, push the tag, and let the release workflow attest provenance and
   upload the artifacts.
7. Verify the checksum and provenance from a clean machine before announcing.
8. Keep the previous installer and last good backup for at least one release cycle.

Rollback is by tag. Never edit a published release in place.
