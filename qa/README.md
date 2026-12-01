# QA artifacts

This folder holds the performance contract and the machine-readable reports the QA workflows
produce. Everything else is ignored, so a local run never adds noise to a PR.

| File | Committed | Purpose |
|---|---|---|
| `perf-baseline.json` | yes | p95 budget and the recorded baseline that `scripts/check-perf.mjs` compares against. |
| `README.md` | yes | This file. |
| `baseline/` | no | Scratch output from Wave 0 measurements (coverage, mutation, bench). |
| `reports/` | no | Load, soak and a11y JSON written by the scripts and nightly workflows. |

## Recording a baseline

1. Start a disposable server with the load dataset and run `npm run test:load`.
2. Confirm the report shows 0 errors and a p95 under the budget.
3. Copy each endpoint's `p95Ms` from `qa/reports/load.json` into `endpoints` here, and fill
   `measuredAt`, `measuredOn` and `rows`.
4. Commit only `qa/perf-baseline.json`. A later run fails when p95 regresses more than
   `maxRegressionPercent` or crosses `p95Ms`.

Never raise a budget to make a red build green. Fix the query, the index or the fixture instead.
