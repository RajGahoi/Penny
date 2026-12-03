# Install matrix

The installer is product code. Every scenario below names a precondition, the command, the expected
result, the evidence to keep and how to clean up. `scripts/qa/install-matrix.mjs` automates the safe
subset (contracts, migration upgrade, Docker config) and writes `qa/reports/install-<scope>.json`.

Run the automated subset:

```bash
node scripts/qa/install-matrix.mjs --scope=source
node scripts/qa/install-matrix.mjs --scope=docker
node scripts/qa/install-matrix.mjs --scope=upgrade
node scripts/qa/install-matrix.mjs --scope=uninstall
node scripts/qa/install-matrix.mjs --scope=failure
# Add --dry-run to print the plan without executing a step.
```

Destructive scenarios (Task Scheduler, hosts file, Docker volumes, an update rollback) run only in an
isolated VM or a disposable CI job. On a real machine, back up `data/`, export the scheduled task XML,
copy `hosts`, and restore in `finally`.

## Windows source install

| #   | Scenario          | Precondition / command                                                                                               | Expected                                                                                 | Evidence / cleanup                                                    |
| --- | ----------------- | -------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| 1   | Clean install     | `npm ci --ignore-scripts`, `require('better-sqlite3')`, `npm run build`, `npm run setup`                             | `/api/health` returns `ok:true`; `npm run service:status` shows loopback only            | `qa/reports/install-source.json`; `service:uninstall`                 |
| 2   | No Administrator  | Run setup in a normal PowerShell                                                                                      | Clear warning; `http://127.0.0.1:41234` works; `penny.localhost` is optional             | Console output; `service:uninstall`                                   |
| 3   | Administrator     | Elevated PowerShell, `npm run service:install`                                                                       | Managed hosts block is added once; `ipconfig /flushdns`; `penny.localhost` resolves       | `hosts` copy; `service:uninstall` removes the block                   |
| 4   | Re-run            | Run `npm run setup` twice                                                                                            | No duplicate hosts block or task; the server still answers                                | Task XML before/after                                                 |
| 5   | Port in use       | Occupy `41234`, run setup                                                                                            | Clear failure, no half-installed service                                                 | Console output; stop the occupying process                            |
| 6   | Lifecycle         | `service:stop`, `start`, `reload`, `uninstall`                                                                       | `data/` survives, hosts block is removed, task is deleted                                | `data/` checksum; task list                                           |
| 7   | Path with spaces  | `PENNY_DIR="C:\\Users\\Me\\Penny Test"` or a Hebrew path                                                             | Quoting holds; service starts                                                             | `service:status`; `service:uninstall`                                 |

## Docker (Windows + Linux)

| #   | Scenario            | Command / precondition                                                                           | Expected                                                                                       | Evidence / cleanup                                                   |
| --- | ------------------- | ------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| 8   | Clean install       | `PENNY_DIR` temp, `COMPOSE_PROJECT_NAME=penny-qa`, `PENNY_VOLUME_NAME=penny-qa-data`             | Build succeeds; healthcheck passes; only `127.0.0.1:41234` is published                         | `qa/reports/install-docker.json`; `docker compose down -v`           |
| 9   | Data persistence    | Add a transaction, `docker compose down`, `up`                                                    | The transaction is still there                                                                  | Screenshot without real data; remove the test volume                 |
| 10  | Upgrade 1.1.1→1.1.2 | `scripts/docker/update.sh` / `.ps1`                                                              | Backup first; tests run in the build; healthy switch                                           | Update log; rollback log                                             |
| 11  | Failed health       | Point the new image at a broken build                                                            | Roll back to `penny:previous`; data untouched                                                  | `qa/reports/install-failure.json`                                    |
| 12  | Docker absent       | Run without Docker or Compose v2                                                                 | Precise message; nothing existing is changed                                                   | Console output                                                       |
| 13  | Import mapping      | `./imports` must be `/data/import`; `defaultImportDir()` is `dataDir()/import`                    | Both paths resolve to the same folder                                                          | Static test; one scanned file                                        |

## Upgrade, uninstall and failure

| #   | Scenario           | Command / precondition                                                        | Expected                                                                                       | Evidence / cleanup                                                   |
| --- | ------------------ | ----------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| 14  | 001–105 → 1.1.2    | Open a database from before 1.1.1; run the app                                | `/api/health`, `/api/diagnostics`, row counts and `checkIntegrity` are healthy; backup exists  | `tests/description-source-migration.test.ts`, `tests/migrate-core.test.ts` |
| 15  | Future version     | `_migrations` contains a file this build does not have                        | Startup refuses without touching the database                                                 | `tests/migrate-core.test.ts`                                          |
| 16  | Uninstall          | `npm run uninstall`                                                           | `data/` is kept; no task or hosts block remains                                                | `data/` checksum; hosts copy                                          |
| 17  | Destructive target | `PENNY_DIR=/`, a drive root, `$HOME`, the repo, or a non-Penny non-empty folder | The installer refuses before deleting anything                                                | `tests/install/installer-safety.test.ts`                              |
| 18  | Stray `$null`      | Run the `.sh`/`.bat` installers from an empty CWD                             | No `$null` file is created; PowerShell redirection stays inside a `-File` script               | `tests/install/cwd-artifacts.test.ts`                                 |
