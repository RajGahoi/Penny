## What and why

<!-- One or two sentences. Link the issue if there is one. -->

## Risk

- User-visible:
- Data or money:
- Security:

## How I checked it

- [ ] `npm run qa:all` passes (typegen, typecheck, lint, format, knip, OpenAPI drift, test focus, security gate, coverage)
- [ ] New logic has a Vitest test with an assertion (no snapshot-only tests)
- [ ] New component has `tests/components/*.test.tsx` with render, interaction, error/empty, keyboard and axe
- [ ] New route is declared in `tests/fixtures/route-policy.ts` and `docs/api/openapi.json` is regenerated
- [ ] E2E or a manual scenario covers the P0 path this touches
- [ ] No committed `.only`; every `.skip`/`.todo` has a reason or `// quarantine: #issue`
- [ ] No required check, coverage floor or mutation threshold was weakened
- [ ] This PR does not touch a sensitive path, or it has the CODEOWNER review it needs
- [ ] UI text added in both `he.json` and `en.json`
- [ ] Screenshots or a visual note for UI changes (he/en, light/dark, mobile/desktop)
- [ ] No real bank data, passwords, account numbers, tokens or screenshots with real data
- [ ] No new dependency without an exact version and a lockfile review

## Coverage

- `npm run test:coverage` totals:
- New or changed files:
- Diff coverage:

## Rollback

<!-- How is this reverted? Does a migration need a backup restore? -->
