# Migration checklist

- [ ] The SQL file has the next number and only additive changes unless the PR explains the
      rewrite.
- [ ] A test applies the previous schema, seeds a realistic row, applies the new file and checks
      the row survived.
- [ ] Foreign keys, cascades and indexes are asserted.
- [ ] A backup made before the migration restores with the new code.
- [ ] `src/server/db/migrate.ts` applies it once and records it in `_migrations`.
- [ ] The change is backward compatible for one version, or the release notes say a rollback
      needs a restore.
- [ ] `npm run test:ops` and the full coverage suite pass.
