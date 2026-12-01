# QA artifacts

This folder holds the performance contract and the machine-readable reports the QA workflows
produce. Everything else is ignored, so a local run never adds noise to a PR.

| File                 | Committed | Purpose                                                                              |
| -------------------- | --------- | ------------------------------------------------------------------------------------ |
| `perf-baseline.json` | yes       | p95 budget and the recorded baseline that `scripts/check-perf.mjs` compares against. |
| `README.md`          | yes       | This file.                                                                           |
| `baseline/`          | no        | Scratch output from Wave 0 measurements (coverage, mutation, bench).                 |
| `reports/`           | no        | Load, soak, flake and a11y JSON written by the scripts and nightly workflows.        |

## Recording a baseline

1. `npm run qa:seed-load -- --rows 36000` builds the deterministic dataset in `qa/.load-data`.
2. Start a disposable server with `PENNY_DATA_DIR=qa/.load-data npm run start` and run
   `npm run test:load`; the nightly `load-and-soak` job does the same.
3. Confirm the report shows 0 errors and a p95 under the budget.
4. Copy each endpoint's `p95Ms` from `qa/reports/load.json` into `endpoints` here, and fill
   `measuredAt`, `measuredOn` and `rows`.
5. Commit only `qa/perf-baseline.json`. A later run fails when p95 regresses more than
   `maxRegressionPercent` or crosses `p95Ms`.

Nightly also runs the soak gate and uploads `qa/reports`. Never raise a budget to make a red build
green. Fix the query, the index or the fixture instead.

## Profiling a budget miss

`npm run qa:profile-home` opens the same `qa/.load-data` database, prints `EXPLAIN QUERY PLAN` and
the average time for each `/api/home` section. It reads only; it never writes to the load dataset.

## Flake report

After a full E2E run, `npm run check:flake` reads `test-results/results.json`, writes
`qa/reports/flake.json` and fails above 1% flaky. Nightly repeats P0 three times so a race has a
chance to show itself; a flake gets the `flaky` issue template and a two-week quarantine.
