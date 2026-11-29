# Release QA checklist

The short form of `docs/qa/release.md`. Every box or no release.

- [ ] `npm run qa:all` on the release commit.
- [ ] `npm run e2e` including `a11y`.
- [ ] `npm run test:load` and `npm run check:perf`.
- [ ] `npm run restore:drill`.
- [ ] ZAP baseline and API scan: no High; Medium has an owner and an expiry.
- [ ] `npm run security:gate` and dependency review.
- [ ] OpenAPI drift clean; no unannounced breaking change.
- [ ] Scorecard has no unexplained red row.
- [ ] Three green nightly runs, flake under 1%.
- [ ] SBOM, checksums, provenance and signed tag.
- [ ] Rollback path documented and the previous installer kept.
