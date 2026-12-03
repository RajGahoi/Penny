# Gap register - v1.1.1

Status of the release work. "Done" means code plus a test or a build-verified screen. This file was
still headed `v1.0` after `v1.1.0` shipped (H-07); deferred rows now carry an owner and a target
instead of "deferred to 1.1".

| Area | Status | Evidence / next step |
|---|---|---|
| Home scope, snapshot, queries, cache, indexes | Done | `tests/home-*.test.ts`, migration 096, baseline |
| External identity, Wise backfill | Done | migration 098, `tests/external-identity.test.ts` |
| Financy, Moneytor, Shavve, PayPal, IBKR, crypto | Done (beta) | clients/sync/tests |
| Beta badges and provider registry | Done | `tests/provider-beta.test.ts` |
| Rehash, per-IP limit, session devices | Done | migration 103, security tests |
| OFX/QFX, QIF/MS Money, YNAB headers | Done | `tests/import-ofx.test.ts`, `tests/import-qif.test.ts` |
| Budget schedules, Ready to Assign, line goals | Done | `tests/budget-period-schedule.test.ts`, `/budget/goals` |
| Payees, merge, lazy backfill | Done | `tests/payees.test.ts` |
| Trash, restore, purge | Done | migration 101, `/trash` |
| Goal shares, progress, pace | Done | migration 102, `tests/goal-accounts.test.ts`, plan API |
| FX display and -no rate- | Done | `tests/fx-convert.test.ts` |
| Bank reconciliation | Done | `/reconciliation`, `tests/reconciliation.test.ts` |
| Reports: trends, cash flow, drivers, contributions, projection | Done | report pages, `tests/sankey.test.ts`, `tests/investment-projection.test.ts` |
| Portfolios, price alerts (migration 104) | Done (balances); broker import via IBKR/API | `tests/price-alerts.test.ts` |
| Dashboard hide/show, reorder, width | Done | `tests/home-board.test.ts` |
| Dashboard free date range | Month strip + report ranges | Backlog (owner: Web/UI) - custom start/end on Home |
| Pivot percent + saved views | Done | `pivot-view.tsx` |
| FIRE real spend/save scenarios | Done in existing FI view | `tests/fi.test.ts`, `tests/fire-variants.test.ts` |
| Tags cap 20, manager | Done in transaction edit | `tests/tag-admin.test.ts` |
| Saved group views | Done | local search/sort presets in `groups-table.tsx` |
| Transaction location + map | Backlog (owner: Web/UI, target 1.2) | privacy/GPS decision + map tile source |
| Rules payee/note/exclude | Backlog (owner: Money/Data, target 1.2) | schema rebuild + exclude in sync pipeline |
| Trackers tag/account/payee/pace | Done: tag/account/payee; pace stays date-based | `tracker-spend.ts`, `tests/tracker-spend.test.ts` |
| Loan payment schedule | Done | `/loans/schedule` |
| Car estimated value | Done | car calculator result |
| Subscription price history | Done in recurring insights | `tests/recurring.test.ts` |
| Subscription reminder | Done: renewal heads-up in recurring insights | `renewals.ts` |
| Notification channels | Done: Telegram/digest/desktop | general settings; email/SMTP is backlog (owner: Sync/Platform, target 1.2) |
| PWA offline + install | Done: cache v3, install card | `public/sw.js`, general settings |
| Apple Shortcuts / SMS | Done | SMS bot + `docs/shortcuts.md` |
| LAN HTTP mutations (secure-context ids) | Done | `src/lib/random-id.ts`, `tests/random-id.test.ts`, `e2e/lan-http.spec.ts` |
| Clipboard/PWA on insecure origin | Done | clipboard buttons hidden with textarea fallback; install card only on `beforeinstallprompt`; `tests/components/sheet-import-card.test.tsx` |
| Install scripts as tested code | Done | `tests/install/*`, early platform/Node checks in `setup.mjs`, hosts orphan/duplicate handling, `parseNetstat`, guarded destructive cleanup in both installers, `scripts/qa/install-matrix.mjs` |
| Docker parallel installs | Done | `${PENNY_CONTAINER_NAME}`, `${PENNY_VOLUME_NAME}` and `${PENNY_IMAGE_TAG}` in `docker-compose.yml` and `scripts/docker/*` |
| Manual-row edits survive sync | Done | migration 106 (`description_source`), `merchant_key` refresh, `memo_source='user'`, account credential move, exact last-4 card match, three-decimal SMS rounding; tests |
| SonarQube self-hosted scan | Partial (release owner) | `sonar-project.properties`, `sonar:scan/issues/gate`, `sonar.yml`; a server, token and pinned scanner image are still organizational actions |
| Coverage 90/85 and mutation 80 | Partial | `coverage:gaps` added; the measured coverage and mutation scores still need raising, not floors lowered |
| Docs/QA and release gates | Updated through this release | run the gate below |
