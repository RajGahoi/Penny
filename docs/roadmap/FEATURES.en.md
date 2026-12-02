# Detailed epics - English

This is the full detail behind the 29 foundational epics in [ROADMAP](../../ROADMAP.md). The 14 life-stage epics are in [LIFE-STAGES](LIFE-STAGES.md). Each epic is a parent Issue. Each child task is one PR.

**How to read a card:**
1. Read "One line" and "Why".
2. If it fits you, read "Build" and "How".
3. Run the "Test" commands.
4. Do not start if "Done when" is unclear. Ask in the Issue.

**Common labels:** `roadmap`, `type:epic`, `area:*`, `priority:P0-P3`, `size:XS-XL`, `difficulty:good-first|intermediate|advanced`. `status:*` labels are not used. Status lives in the Project.

---

<a id="category-1"></a>
## Category 1: Community and contribution

| ID | Feature | Priority | Size | Skills | First slice |
|---|---|---|---|---|---|
| C1.1 | Ten good first issues | P0 | S | Docs/QA | Write the first 3 issues |
| C1.2 | Bilingual contributor playbook | P0 | M | Docs | Translate the first 5 steps |
| C1.3 | Issue and project system | P0 | S | Ops | Create 5 labels |
| C1.4 | Translation and RTL QA | P1 | S | i18n/Frontend | Add a placeholder test |

### <a id="c1-1"></a> C1.1 · Ten good first issues
`P0` · `S` · `Docs/QA` · `#good-first-issue` `#help wanted`

**One line:** Ten tasks of 30-120 minutes, each with an exact file, change and test.
**Why:** A new contributor should not guess where to start. This is also the last open item in the QA scorecard.
**Build:**
- [ ] `docs/roadmap/GOOD-FIRST-ISSUES.md` with 12 tasks.
- [ ] 10 open, labelled issues, added to the Project.
- [ ] Each issue has a file, test, "done when" and time estimate.

**How:**
1. Open `docs/roadmap/GOOD-FIRST-ISSUES.md` and pick 10 items.
2. Create one issue per item with `roadmap_task.yml`.
3. Add the file and test link, and set `Difficulty: Good first`.
4. Add `good first issue`, `help wanted`, `area:*`.
5. Ask two new contributors to follow the steps and mark where they got stuck.

**Test:**
- `npm run check:test-focus`
- `npm run test:changed`
- Human check: a new contributor completes one task without asking a question.

**Done when:**
- [ ] 10 issues are open and labelled.
- [ ] Each has a file, test and DoD.
- [ ] A new contributor completed at least one.

**First slice:** Write the first 3 issues.
**Out of scope:** paid pilot, marketing, ads.

### <a id="c1-2"></a> C1.2 · Bilingual contributor playbook
`P0` · `M` · `Docs` · `#documentation` `#good-first-issue`

**One line:** One guide from "I want to help" to a merged PR, in Hebrew and English.
**Why:** The current docs are split across README, CONTRIBUTING and docs/testing. A new contributor gets lost.
**Build:**
- [ ] `docs/roadmap/CONTRIBUTOR-PLAYBOOK.md` with a Hebrew and an English section.
- [ ] A code path and a non-code path.
- [ ] A claim template and a PR template.
- [ ] Links to `docs/testing.md`, `docs/qa/p0-flows.md` and `docs/qa/checklists/`.

**How:**
1. Write the 8 steps: pick, claim, fork, setup, branch, implement, test, PR.
2. Add 6 non-code paths: testing, translation, docs, design, accessibility, source research.
3. Add "if stuck for 20 minutes" and ask in the issue.
4. Link every step to a real file and a real command.
5. Ask a new contributor to run it and mark gaps.

**Test:**
- Check every link manually.
- A new contributor reaches a first PR.
- `npm run format:check` does not cover docs, but keep the style.

**Done when:**
- [ ] The guide exists in both languages.
- [ ] Every command was run for real.
- [ ] A new contributor completed the path.

**First slice:** Translate the first 5 steps.
**Out of scope:** video courses, paid training.

### <a id="c1-3"></a> C1.3 · Issue and project system
`P0` · `S` · `Ops` · `#documentation` `#area:community`

**One line:** Issues are the source of truth, Projects is the view, Markdown is the narrative. No duplicated status.
**Why:** Without a system, the roadmap becomes a wish list. With one, every contributor knows what is open, taken and next.
**Build:**
- [ ] `docs/roadmap/ISSUE-PROJECTS.md` with labels, fields, views and automations.
- [ ] A Project called `Penny Roadmap`.
- [ ] 8 views: Roadmap, Board, Good First, Help Wanted, By Category, My Work, Blocked, Recently Done.
- [ ] 4 milestones: v1.2, v1.3, v1.4, v2.0.

**How:**
1. Create the labels from the document.
2. Create a Project and add fields: Status, Category, Priority, Size, Difficulty, Skill, Release, Owner, Official source.
3. Create the 8 views.
4. Enable automations: add by `roadmap`, close to Done, linked PR to In review.
5. Create a parent issue per epic, add 2-4 child issues, add them to the Project.
6. Pin a "Roadmap index" issue with links to all epics.

**Test:**
- `gh project view --owner <owner>`
- `gh issue list --label "good first issue"`
- Open all 8 views and check critical fields.

**Done when:**
- [ ] Every epic is a parent issue with child issues.
- [ ] Every issue has Category, Priority, Size, Difficulty.
- [ ] All 8 views work.

**First slice:** Create 5 labels and the Priority field.
**Out of scope:** custom GitHub Actions automation in this phase.

### <a id="c1-4"></a> C1.4 · Translation and RTL QA
`P1` · `S` · `i18n/Frontend` · `#area:i18n` `#type:test`

**One line:** No missing key, no empty string, no RTL break, no English text in the middle of Hebrew.
**Why:** Every feature adds copy. Without a test, `he.json` and `en.json` drift.
**Build:**
- [ ] Extend `tests/i18n.test.ts`: identical keys, no empty values, matching placeholders.
- [ ] RTL check for 5 main screens.
- [ ] A fixed Israeli glossary: pension, provident, study fund, credit points, VAT.
- [ ] Hebrew and English screenshots in the PR.

**How:**
1. Add a test that compares placeholders such as `{count}`.
2. Add a test that rejects an empty string.
3. Add an RTL check with `dir="rtl"` and logical `start/end` properties.
4. Add a PR checklist item.
5. Run it on Home, Transactions, Budget, Pension and Tax Center.

**Test:**
- `npm test -- tests/i18n.test.ts`
- `npm run test:a11y`
- `npm run visual` when available.

**Done when:**
- [ ] `tests/i18n.test.ts` covers placeholders and empty strings.
- [ ] 5 screens were checked in Hebrew and English.
- [ ] No hard-coded UI text.

**First slice:** Add the placeholder test.
**Out of scope:** additional languages.

---

<a id="category-2"></a>
## Category 2: Connections and data

| ID | Feature | Priority | Size | Skills | First slice |
|---|---|---|---|---|---|
| C2.1 | Bank and card coverage | P1 | L | Backend/QA | Add one bank fixture |
| C2.2 | Pension clearing-house parser | P1 | L | Backend/Data | Map 5 fields |
| C2.3 | Import quality: PDF, OFX, CSV, duplicates | P1 | M | Data/QA | Add one Israeli fixture |
| C2.4 | Sync reliability and support bundle | P1 | M | Backend/Ops | Add a staleness alert |

### <a id="c2-1"></a> C2.1 · Bank and card coverage
`P1` · `L` · `Backend/QA` · `#area:connections` `#help wanted`

**One line:** Every new connection ships with a synthetic fixture, a mapping, a test and a beta badge. No promise of universal coverage.
**Why:** Coverage is an Israeli advantage, but every bank change breaks a scraper. Fixtures let us fix it without a real account.
**Build:**
- [ ] Add a provider to `BANK_PROVIDERS` and `src/server/scrapers/index.ts`.
- [ ] A synthetic fixture under `tests/fixtures/`.
- [ ] A mapping test and a changed-site failure test.
- [ ] A `beta` badge and a row in `docs/connections.md`.
- [ ] Beta exit: 30 days, 3 green nightly runs, 0 P1 bugs, 50 successful syncs.

**How:**
1. Read `docs/connections.md` and `src/lib/types.ts`.
2. Add the provider and the mapping.
3. Create a fixture with transactions, cards and transfers.
4. Add a success, an error and a mismatched-total test.
5. Add the badge to setup and bank detail.
6. Update the doc and CHANGELOG.

**Test:**
- `npm run test:import`
- `npm run test:jobs`
- `npm run e2e:p0`
- At least one nightly run.

**Done when:**
- [ ] The provider works against the fixture.
- [ ] A site failure is a clear error, not a hang.
- [ ] Docs and beta badge are updated.

**First slice:** Add a fixture and a mapping test for an existing provider.
**Out of scope:** universal bank coverage, real account data.

### <a id="c2-2"></a> C2.2 · Pension clearing-house report parser
`P1` · `L` · `Backend/Data` · `#area:pension` `#israel`

**One line:** Read the clearing-house report and map it to products, fees, deposits, tracks and insurance.
**Why:** This is the explicit gap in `docs/features.md`. Today an agent report can be imported as JSON, but not the official clearing-house report.
**Build:**
- [ ] A parser for the clearing-house CSV or JSON.
- [ ] Product mapping: pension, provident, study fund, manager insurance.
- [ ] Duplicate detection by policy number, provider and type.
- [ ] A summary: balance, deposit fee, balance fee, tracks.
- [ ] Source, year and as-of date.

**How:**
1. Read `docs/pension-report.md` and `src/lib/pension-report.ts`.
2. Add a synthetic input sample under `public/` or `tests/fixtures/`.
3. Write a pure parser under `src/server/pension/` that returns existing types.
4. Add `POST /api/pension/report` or extend the existing route.
5. Add a migration only if a new field is really needed. Use the next number.
6. Add an import screen and clear errors.

**Test:**
- `npm test -- tests/pension-report.test.ts tests/pension-report-csv.test.ts`
- `npm run test:ops` if there is a migration.
- `npm run check:openapi` if there is a new route.

**Done when:**
- [ ] A synthetic clearing-house report imports without duplicates.
- [ ] Mismatched totals are rejected with an explanation.
- [ ] Every product appears in assets and pension.

**First slice:** Map 5 fields from the report to existing types.
**Out of scope:** OCR for a scanned PDF, a direct clearing-house connection.

### <a id="c2-3"></a> C2.3 · Import quality: PDF, OFX, CSV and duplicates
`P1` · `M` · `Data/QA` · `#area:import` `#help wanted`

**One line:** Every Israeli format imports, every duplicate is marked, and every import can be undone.
**Why:** Most users arrive through a file, not a sync. A failed import is instant loss of trust.
**Build:**
- [ ] Fixtures for 3 Israeli formats: bank, card, OFX.
- [ ] Duplicate detection with confidence, not silence.
- [ ] A "possible duplicate" state in the import screen.
- [ ] Full undo for a batch and a chunk.
- [ ] Human error copy in Hebrew and English.

**How:**
1. Read `docs/importing.md`, `src/lib/file-import.ts` and `src/lib/ofx.ts`.
2. Add a synthetic fixture per format.
3. Add parse, dedupe and undo tests.
4. Add the confidence field to the view, not the table.
5. Add a link to fix the mapping.

**Test:**
- `npm run test:import`
- `npm run e2e:p0`
- `npm run test:changed`

**Done when:**
- [ ] 3 formats load in tests.
- [ ] A duplicate is not silently dropped.
- [ ] Undo restores the previous state.

**First slice:** Add one Israeli fixture and a parse test.
**Out of scope:** every scanned PDF, AI for every file.

### <a id="c2-4"></a> C2.4 · Sync reliability and support bundle
`P1` · `M` · `Backend/Ops` · `#area:connections` `#type:bug`

**One line:** When a connection fails, you see it before the numbers lie. When you report it, the bundle is clean.
**Why:** Scrapers break. The priority is a visible failure, a bounded retry and a support message without sensitive data.
**Build:**
- [ ] Staleness alert: a connection has not synced for 48 hours.
- [ ] Retry with backoff and an attempt limit.
- [ ] A dead-letter path for a failed job.
- [ ] A support bundle with redacted logs, version, connection state and stats.
- [ ] A "copy diagnostics" button without tokens or account numbers.

**How:**
1. Read `docs/backend-operations.md` and `src/lib/sync-errors.ts`.
2. Add a staleness check under `src/server/sync/`.
3. Add redaction to the support bundle.
4. Add a view in `src/app/settings/sync-logs/page.tsx`.
5. Add chaos tests.

**Test:**
- `npm run test:jobs`
- `npm run qa:chaos`
- `npm run test:security` for redaction.

**Done when:**
- [ ] A stuck connection is flagged automatically.
- [ ] Retry does not duplicate.
- [ ] The support bundle contains no secrets.

**First slice:** Add a staleness check to an existing job.
**Out of scope:** cloud monitoring, SMS alerts.

---

<a id="category-3"></a>
## Category 3: Daily cash flow

| ID | Feature | Priority | Size | Skills | First slice |
|---|---|---|---|---|---|
| C3.1 | Free-to-spend card | P1 | M | Fullstack | Compute available balance |
| C3.2 | Smart calendar and heatmap | P2 | M | Frontend | Add a filter |
| C3.3 | Anomaly insights | P1 | M | Data/Fullstack | Detect a large charge |

### <a id="c3-1"></a> C3.1 · Free-to-spend card
`P1` · `M` · `Fullstack` · `#area:cashflow` `#help wanted`

**One line:** "How much is left until payday, after everything already committed" - one number, with a breakdown you can verify.
**Why:** This is the number one household question in Israel. A forecast exists, but not always one decision card.
**Build:**
- [ ] Available = cash minus card bills minus standing orders minus reserved cash.
- [ ] Breakdown: expected salary, bills, cards, overdraft, emergency fund.
- [ ] Empty state and stale-connection state.
- [ ] A link to the source of each part.
- [ ] Full accessibility and privacy mode.

**How:**
1. Read `src/lib/cash-ahead.ts`, `src/lib/balance-forecast.ts`, `src/app/today/page.tsx`.
2. Add a pure function that returns the breakdown, not just a number.
3. Connect it to `/api/today` or `/api/cash-ahead`.
4. Add a component in `src/components/home/today-card.tsx`.
5. Add unit, component and e2e tests.

**Test:**
- `npm test -- tests/cash-ahead.test.ts tests/accounts-forecast.test.ts`
- `npm run test:components`
- `npm run e2e:p0`

**Done when:**
- [ ] The number matches the existing forecast.
- [ ] The breakdown explains every part.
- [ ] Empty and stale states exist.

**First slice:** Write the pure available-balance function.
**Out of scope:** spending advice, payment automation.

### <a id="c3-2"></a> C3.2 · Smart calendar and heatmap
`P2` · `M` · `Frontend` · `#area:cashflow` `#good-first-issue`

**One line:** One calendar shows what is due, planned and recurring, and where the month is heavy.
**Why:** Cash flow is a schedule, not only a table. A calendar lowers cognitive load.
**Build:**
- [ ] A heatmap by daily spending.
- [ ] Filters: all, planned, recurring.
- [ ] Month and week views.
- [ ] A link to the transaction or plan.
- [ ] Israeli holidays and Shabbat as context, not a constraint.

**How:**
1. Read `src/app/calendar/page.tsx`, `src/components/calendar/calendar-view.tsx`, `src/lib/calendar.ts`.
2. Add a pure daily-load calculation.
3. Use accessible colour classes, not colour alone.
4. Add filters and an empty state.
5. Add component and e2e tests.

**Test:**
- `npm test -- tests/calendar.test.ts tests/calendar-db.test.ts`
- `npm run test:components`
- `npm run test:a11y`

**Done when:**
- [ ] The map is readable in black and white.
- [ ] The filter works and explains itself.
- [ ] No overflow on mobile.

**First slice:** Add the planned/recurring filter with a test.
**Out of scope:** Google Calendar sync, automatic reminders.

### <a id="c3-3"></a> C3.3 · Anomaly insights
`P1` · `M` · `Data/Fullstack` · `#area:insights` `#help wanted`

**One line:** "Something changed" with evidence: a large charge, a category jump, a more expensive subscription.
**Why:** People do not read 300 transactions. They need 3 things worth checking.
**Build:**
- [ ] Detect a charge that is unusual against 90 days.
- [ ] Detect a category jump against six months.
- [ ] Detect a subscription price change.
- [ ] An evidence card: amount, period, source, action.
- [ ] Dismiss and snooze with persistence.

**How:**
1. Read `src/lib/spend-change.ts`, `src/server/insights/`, `src/app/insights/page.tsx`.
2. Add a conservative, explained threshold. No AI.
3. Add evidence to every insight.
4. Add dismiss and snooze in `insight-state`.
5. Add tests with synthetic data.

**Test:**
- `npm test -- tests/spend-change.test.ts tests/insights-data.test.ts`
- `npm run test:components`
- `npm run e2e:p0`

**Done when:**
- [ ] No insight without evidence.
- [ ] It can be muted without deletion.
- [ ] No shaming language.

**First slice:** Add large-charge detection with a test.
**Out of scope:** AI forecasting, financial advice.

---

<a id="category-4"></a>
## Category 4: Budget and goals

| ID | Feature | Priority | Size | Skills | First slice |
|---|---|---|---|---|---|
| C4.1 | Tag-based budgeting and tag analysis | P1 | M | Fullstack | Add a tag to a budget |
| C4.2 | Rich budgeting: safe-to-spend, rollover, alerts | P1 | M | Fullstack | Explain rollover |
| C4.3 | Shared goals and recurring payments in pace | P1 | M | Fullstack | Link a goal to an account |

### <a id="c4-1"></a> C4.1 · Tag-based budgeting and tag analysis
`P1` · `M` · `Fullstack` · `#area:budget` `#help wanted`

**One line:** Tags become a budgeting tool, not another field: Need, Want, Save, 50/30/20, and a monthly analysis.
**Why:** Tags exist, but they have no path to a budget. A small gap with a large effect.
**Build:**
- [ ] A budget by one tag or a tag group.
- [ ] A tag-analysis widget with a date range.
- [ ] A 50/30/20 comparison.
- [ ] Merge duplicate tags without losing history.
- [ ] An empty state and an explanation.

**How:**
1. Read `src/lib/tags.ts`, `src/app/settings/tags/page.tsx`, `src/app/budget/page.tsx`.
2. Add a scope field to a budget or a link table. A new migration if needed.
3. Add a route or extend `/api/budgets`.
4. Add a widget under `src/components/dashboard/`.
5. Add `tags`, `budget-*` and component tests.

**Test:**
- `npm test -- tests/tags.test.ts tests/tag-admin.test.ts tests/budget-studio.test.ts`
- `npm run test:components`
- `npm run check:openapi` if there is a new route.

**Done when:**
- [ ] A budget can be based on a tag.
- [ ] The analysis shows amount and share.
- [ ] A merge does not break transactions.

**First slice:** Show a tag in an existing budget view.
**Out of scope:** AI auto-budgeting, penalties.

### <a id="c4-2"></a> C4.2 · Rich budgeting: safe-to-spend, rollover and alerts
`P1` · `M` · `Fullstack` · `#area:budget`

**One line:** A budget that tells you not only what was spent, but what is safe to spend now and what carried over.
**Why:** Envelopes and pace exist, but the user still has to understand rollover and decide alone.
**Build:**
- [ ] A visual rollover explanation.
- [ ] Daily or weekly safe-to-spend.
- [ ] An alert before overspending, not after.
- [ ] Quiet hours and channel preferences.
- [ ] An "I know, do not nag" state.

**How:**
1. Read `src/lib/envelope.ts`, `src/lib/budget-studio.ts`, `src/lib/plan.ts`.
2. Add a pure safe-to-spend calculation.
3. Add an alert in `src/lib/notifications.ts` with `quiet-hours`.
4. Add UI in `src/app/budget/page.tsx`.
5. Add `envelope`, `budget-flex` and `notifications` tests.

**Test:**
- `npm test -- tests/envelope.test.ts tests/budget-flex.test.ts tests/notifications.test.ts`
- `npm run test:components`
- `npm run e2e:p0`

**Done when:**
- [ ] Rollover is explained on screen.
- [ ] No alert during quiet hours.
- [ ] It can be turned off in one click.

**First slice:** Add the rollover explanation with a state screenshot.
**Out of scope:** gamification, streaks, shaming.

### <a id="c4-3"></a> C4.3 · Shared goals and recurring payments in pace
`P1` · `M` · `Fullstack` · `#area:goals` `#area:cashflow`

**One line:** A goal is not a single number: it is shared with the household, linked to an account, and aware of recurring charges.
**Why:** Goals exist, and so do recurring charges. Connecting them is what turns a plan into reality.
**Build:**
- [ ] A shared goal with an owner and a source account.
- [ ] Automatic progress from deposits.
- [ ] The effect of a standing order on the target date.
- [ ] A "what if I save more" scenario.
- [ ] Evidence for the calculation.

**How:**
1. Read `src/app/budget/goals/page.tsx`, `src/lib/goal-feasibility.ts`, `src/server/db/queries/goal-accounts.ts`.
2. Add a goal-account link if missing.
3. Add the periodic effect.
4. Add the scenario UI.
5. Add `goal-*`, `periodic` and `recurring` tests.

**Test:**
- `npm test -- tests/goal-accounts.test.ts tests/goal-feasibility.test.ts tests/periodic.test.ts`
- `npm run test:components`
- `npm run e2e:p0`

**Done when:**
- [ ] A shared goal is visible to every household member.
- [ ] A recurring charge changes the target date.
- [ ] The calculation is visible.

**First slice:** Link a goal to an existing account.
**Out of scope:** automatic money movement, bank sync.

---

<a id="category-5"></a>
## Category 5: Wealth, pension and investments

| ID | Feature | Priority | Size | Skills | First slice |
|---|---|---|---|---|---|
| C5.1 | Pension as a first-class asset | P1 | L | Fullstack/Data | Add liquidity and lock-in |
| C5.2 | Manual investments and commodities | P1 | M | Fullstack | Add a no-ticker asset |
| C5.3 | Dividends and share splits | P1 | L | Backend/Data | Add a manual dividend |
| C5.4 | Portfolio analytics | P2 | M | Fullstack | Add currency exposure |

### <a id="c5-1"></a> C5.1 · Pension as a first-class asset class
`P1` · `L` · `Fullstack/Data` · `#area:pension` `#israel`

**One line:** Pension is an asset, but not a liquid one. It counts in net worth, and it must not count as accessible in FIRE.
**Why:** In Israel, pension is often the largest household asset and it is locked until retirement. Without separation, FIRE lies.
**Build:**
- [ ] Separate asset types: pension, provident, study fund, manager insurance.
- [ ] Liquidity: liquid, locked, conditionally liquid.
- [ ] Net worth includes pension.
- [ ] FIRE separates liquid and locked wealth.
- [ ] Optional Sankey chart.
- [ ] As-of date and source.

**How:**
1. Read `src/lib/pension.ts`, `src/lib/retirement.ts`, `src/server/markets/portfolio.ts`.
2. Add `liquidity` or `lockUntil` to the asset type.
3. Update `UNTAXED` and `src/lib/plan.ts`.
4. Show it in `src/app/investments/page.tsx`, `src/app/net-worth/page.tsx`, `src/app/fi/page.tsx`.
5. Add `pension`, `retirement` and `allocation` tests.

**Test:**
- `npm test -- tests/pension.test.ts tests/retirement.test.ts tests/allocation.test.ts`
- `npm run test:components`
- `npm run e2e:p0`

**Done when:**
- [ ] Pension is counted in net worth.
- [ ] FIRE does not treat locked money as liquid.
- [ ] Every product shows liquidity and source.

**First slice:** Add a liquidity field to an existing pension product.
**Out of scope:** retirement advice, a binding annuity forecast.

### <a id="c5-2"></a> C5.2 · Manual investments and commodities
`P1` · `M` · `Fullstack` · `#area:wealth` `#help wanted`

**One line:** Anything without a ticker can enter: pension fund, T-bill, private deal, physical gold.
**Why:** A real Israeli portfolio contains products without a public symbol. Without this, the user keeps them outside the app.
**Build:**
- [ ] A manual asset with value, cost, currency and date.
- [ ] Commodities: gold, silver, platinum, quantity and source price.
- [ ] It participates in allocation and net worth.
- [ ] It is marked "estimate", not "live price".
- [ ] A link to a source or note.

**How:**
1. Read `src/app/api/assets/route.ts`, `src/lib/asset-input.ts`, `src/lib/holdings.ts`.
2. Add a `manual` or `commodity` type or field.
3. Add a form in `src/app/investments/page.tsx`.
4. Add value and allocation logic.
5. Add `holdings` and `allocation` tests.

**Test:**
- `npm test -- tests/holdings.test.ts tests/allocation.test.ts`
- `npm run test:components`
- `npm run check:openapi`

**Done when:**
- [ ] A manual asset counts in net worth.
- [ ] A commodity shows quantity and source.
- [ ] No live price is shown when none exists.

**First slice:** Add a manual no-ticker asset to an existing account.
**Out of scope:** trading, buy or sell, commodity advice.

### <a id="c5-3"></a> C5.3 · Dividends and share splits
`P1` · `L` · `Backend/Data` · `#area:wealth` `#israel`

**One line:** A real portfolio receives dividends, withholding and splits. The app must show them without breaking cost basis.
**Why:** 25% dividend tax, foreign withholding and a split all change return and future tax.
**Build:**
- [ ] Record a dividend manually or from an import.
- [ ] Withholding by source.
- [ ] A split: quantity multiplies, cost basis divides.
- [ ] Effect on return, cost and deferred tax.
- [ ] Evidence for every event.

**How:**
1. Read `src/lib/holding-gain.ts`, `src/lib/holding-trades.ts`, `src/server/markets/portfolio.ts`.
2. Add an event table or extend `holding_trades`. A new migration.
3. Add or extend `/api/assets/[id]/trades`.
4. Add UI in `src/app/investments/page.tsx`.
5. Add `holding-gain` and `holding-trades` tests.

**Test:**
- `npm test -- tests/holding-gain.test.ts tests/holding-trades.test.ts`
- `npm run test:ops` if there is a migration.
- `npm run check:openapi`

**Done when:**
- [ ] A dividend is not counted as real return without withholding.
- [ ] A split does not change portfolio value.
- [ ] Every event shows a source.

**First slice:** Add a manual dividend with a test.
**Out of scope:** company data feeds, automatic tax filing.

### <a id="c5-4"></a> C5.4 · Portfolio analytics
`P2` · `M` · `Fullstack` · `#area:wealth`

**One line:** See concentration, exposure, currency, sector and top gainers and losers, without advice.
**Why:** Israeli portfolios tend to concentrate in banks, real estate and ILS. FX exposure should be a decision, not a surprise.
**Build:**
- [ ] Breakdown by asset type, currency, sector and country.
- [ ] Concentration: share of the portfolio in one asset.
- [ ] Top 5 gainers and losers.
- [ ] ILS versus FX exposure.
- [ ] "What changes if I sell X" without a recommendation.

**How:**
1. Read `src/lib/allocation.ts`, `src/server/markets/portfolio.ts`, `src/app/investments/page.tsx`.
2. Add a pure breakdown calculation.
3. Add chart components under `src/components/investments/`.
4. Add a "no sector data" state.
5. Add `allocation` and component tests.

**Test:**
- `npm test -- tests/allocation.test.ts`
- `npm run test:components`
- `npm run test:a11y`

**Done when:**
- [ ] The breakdown sums to 100% or shows "other".
- [ ] No chart without a source.
- [ ] No advisory language.

**First slice:** Add currency exposure with a test.
**Out of scope:** market forecasts, stock ratings.

---

<a id="category-6"></a>
## Category 6: Tax, rights and insurance

| ID | Feature | Priority | Size | Skills | First slice |
|---|---|---|---|---|---|
| C6.1 | Israeli tax center | P0 | L | Fullstack/Data | Compute one sale gain |
| C6.2 | Tax forms and refunds pack | P1 | M | Product/Docs | Add a 135 checklist |
| C6.3 | Insurance and rights in one place | P1 | M | Fullstack | Detect duplicate cover |

### <a id="c6-1"></a> C6.1 · Israeli tax center
`P0` · `L` · `Fullstack/Data` · `#area:tax` `#israel` `#security`

**One line:** One center that understands year, residency, account type and asset type, and shows estimated tax with a source and an explanation.
**Why:** This is the most Israeli and most expensive gap. 25% real gain, 30% substantial shareholder, surtax, foreign withholding, losses and Form 1320/1325.
**Build:**
- [ ] Tax profile: year, residency, account type, asset type.
- [ ] Real capital gain or loss, including inflation.
- [ ] Dividend and interest, including withholding and foreign tax credit.
- [ ] "What if I sell" with a breakdown.
- [ ] Loss offset and carry-forward.
- [ ] An official source and year for every parameter.
- [ ] A statement: estimate, not advice and not filing.

**How:**
1. Read `src/lib/tax-pack.ts`, `src/lib/tax-packs/2026.json`, `src/server/tax/packs.ts`, `src/lib/il-defaults.ts`.
2. Add `TaxProfile` and `TaxLot` types if needed.
3. Add a pure engine in `src/lib/tax-center.ts`.
4. Add `/api/tax` and declare it in `tests/fixtures/route-policy.ts`.
5. Add a `/tax` screen with a breakdown and evidence.
6. Add a migration only to store a profile or lots.
7. Add unit, route, component and e2e tests.

**Test:**
- `npm test -- tests/tax-pack.test.ts tests/tax-benefits.test.ts tests/tax-center.test.ts`
- `npm run check:openapi`
- `npm run test:security`
- `npm run e2e:p0`

**Done when:**
- [ ] Every number on the screen can be reproduced from the input.
- [ ] Every parameter has a year and a source.
- [ ] "What if I sell" shows tax, cash flow and trade-off.
- [ ] No promise of a refund and no advice.

**First slice:** Compute one sale gain with a test.
**Out of scope:** filing, representing a user, aggressive tax planning.

### <a id="c6-2"></a> C6.2 · Tax forms and refunds pack
`P1` · `M` · `Product/Docs` · `#area:tax` `#israel`

**One line:** One checklist per form: 135, 867, 1320/1325, section 46, credit points, with an official link.
**Why:** People do not know which form applies. We do not file, but we can explain what exists and what is required.
**Build:**
- [ ] A 135 refund checklist.
- [ ] A 867 loss offset.
- [ ] Capital gains 1320/1325.
- [ ] Section 46 donations.
- [ ] Credit points and eligibility periods.
- [ ] Year, source and a link to the official process.

**How:**
1. Read `src/app/calculators/credit-points/page.tsx`, `src/app/calculators/lossOffset/page.tsx`, `src/lib/tax-benefits.ts`.
2. Add a structured content file per form.
3. Add an official link and year.
4. Add a combined screen or extend `src/app/calculators/`.
5. Add content and link tests.

**Test:**
- `npm test -- tests/tax-benefits.test.ts tests/calculators.test.ts`
- `npm run test:components`
- A manual link check.

**Done when:**
- [ ] Every form has a purpose, eligibility, documents and a link.
- [ ] There is a year and a review date.
- [ ] There is a clear "we do not file" statement.

**First slice:** Add a 135 checklist with 5 items.
**Out of scope:** filling forms, payment, representation.

### <a id="c6-3"></a> C6.3 · Insurance and rights in one place
`P1` · `M` · `Fullstack` · `#area:insurance` `#area:rights`

**One line:** Every policy, renewal, duplicate and right in one place, with a link to action.
**Why:** Duplicate insurance and forgotten rights are two expensive mistakes. Both can be detected without advice.
**Build:**
- [ ] Map policies by cover type.
- [ ] Detect duplicate and missing cover.
- [ ] A renewal and payment calendar.
- [ ] A link to the document and the payment.
- [ ] Rights: reserves, arnona, work grant, child savings, lost money.
- [ ] An official source for every right.

**How:**
1. Read `src/app/insurance/page.tsx`, `src/lib/insurance.ts`, `src/app/calculators/rights/page.tsx`.
2. Add a cover-type map.
3. Add duplicate and missing calculations.
4. Add the renewal calendar.
5. Add a rights card with an official link.
6. Add `insurance` and component tests.

**Test:**
- `npm test -- tests/insurance.test.ts`
- `npm run test:components`
- `npm run test:a11y`

**Done when:**
- [ ] A duplicate is marked with an explanation.
- [ ] A renewal appears in the calendar.
- [ ] Every right has a source and a year.

**First slice:** Detect a duplicate between two policies.
**Out of scope:** selling insurance, price comparison, product recommendation.

---

<a id="category-7"></a>
## Category 7: Life planning and big decisions

| ID | Feature | Priority | Size | Skills | First slice |
|---|---|---|---|---|---|
| C7.1 | Retirement planner with Monte Carlo | P1 | L | Fullstack/Data | Connect fiOdds to a screen |
| C7.2 | Life events and milestones | P2 | M | Fullstack | Add one event to a chart |
| C7.3 | Mortgage and property deep dive | P2 | M | Fullstack | Add LTV |

### <a id="c7-1"></a> C7.1 · Retirement planner with Monte Carlo
`P1` · `L` · `Fullstack/Data` · `#area:planning` `#israel`

**One line:** Not "you will have X", but a range: p10, p50, p90, with assumptions for tax, return, withdrawal and retirement age.
**Why:** The function exists in `src/lib/fi.ts`, but the user cannot see it. In Israel it also needs a bridge to 67 and annuity versus lump sum.
**Build:**
- [ ] An assumptions form: return, standard deviation, inflation, withdrawal, age.
- [ ] Outputs: probability, p10/p50/p90, target year.
- [ ] Scenarios: early retirement, part-time work, annuity.
- [ ] A comparison with the base plan.
- [ ] A warning: estimate, not a promise.

**How:**
1. Read `src/lib/fi.ts` (`fiOdds`), `src/lib/retirement.ts`, `src/app/fi/page.tsx`.
2. Add a pure function that returns the full result.
3. Connect it to `/api/fi`.
4. Add UI in `src/app/fi/page.tsx` or `src/app/life/page.tsx`.
5. Add `fi`, `fire-variants` and `retirement` tests.

**Test:**
- `npm test -- tests/fi.test.ts tests/fire-variants.test.ts tests/retirement.test.ts`
- `npm run test:components`
- `npm run e2e:p0`

**Done when:**
- [ ] The screen shows a range, not one number.
- [ ] Every assumption is editable.
- [ ] There is an as-of date and an explanation.

**First slice:** Connect `fiOdds` to an existing screen with 3 assumptions.
**Out of scope:** market forecast, retirement advice.

### <a id="c7-2"></a> C7.2 · Life events and milestones
`P2` · `M` · `Fullstack` · `#area:planning` `#help wanted`

**One line:** A big event enters once and affects cash flow, net worth, FIRE and retirement.
**Why:** Life is not linear. Car, home, birth, discharge, reserves, bonus, a pension that becomes accessible.
**Build:**
- [ ] Event model: date, amount, one-off or monthly, category.
- [ ] A marker on the net worth and FI charts.
- [ ] Effect on forecast and cash flow.
- [ ] Israeli events: reserves, discharge, birth, aliyah, purchase.
- [ ] A "what if" state without saving.

**How:**
1. Read `src/lib/milestones.ts`, `src/lib/scenario.ts`, `src/lib/life-stages.ts`.
2. Add an event type and a conversion to `FiEvent`.
3. Add markers to charts.
4. Add UI in `src/app/journey/page.tsx` and `src/app/fi/page.tsx`.
5. Add `scenario`, `life-stages` and `milestones` tests.

**Test:**
- `npm test -- tests/scenario.test.ts tests/life-stages.test.ts tests/milestones.test.ts`
- `npm run test:components`
- `npm run e2e:p0`

**Done when:**
- [ ] An event appears on a chart with a date.
- [ ] An event can be turned off without deletion.
- [ ] The effect is explained.

**First slice:** Add a one-off event to an existing chart.
**Out of scope:** family calendar, social reminders.

### <a id="c7-3"></a> C7.3 · Mortgage and property deep dive
`P2` · `M` · `Fullstack` · `#area:housing` `#israel`

**One line:** A mortgage is a mix, not one rate: tracks, indexation, prime, amortization, LTV and ownership costs.
**Why:** A mortgage is the largest Israeli commitment. A calculator exists, but not a full link to the property, loan and forecast.
**Build:**
- [ ] Principal and interest split over time.
- [ ] LTV and property value.
- [ ] Tracks: prime, fixed, variable, indexed.
- [ ] Early repayment versus investing.
- [ ] Ownership costs: arnona, building fees, insurance, maintenance.
- [ ] Purchase tax as input, not advice.

**How:**
1. Read `src/lib/mortgage.ts`, `src/lib/property.ts`, `src/app/loans/page.tsx`.
2. Add a mix and amortization calculation.
3. Link it to the property in `src/app/net-worth/page.tsx`.
4. Add a repay versus invest scenario.
5. Add `mortgage` and `property` tests.

**Test:**
- `npm test -- tests/mortgage.test.ts tests/property.test.ts`
- `npm run test:components`
- `npm run e2e:p0`

**Done when:**
- [ ] The schedule shows principal and interest.
- [ ] LTV uses the current value.
- [ ] A property estimate is labelled as an estimate with a source.

**First slice:** Add LTV to an existing property.
**Out of scope:** mortgage offers, bank contact.

---

<a id="category-8"></a>
## Category 8: Trust, accessibility and platforms

| ID | Feature | Priority | Size | Skills | First slice |
|---|---|---|---|---|---|
| C8.1 | Accessibility completion | P1 | M | Frontend/QA | Add a keyboard path |
| C8.2 | PWA and mobile | P1 | M | Frontend | Add install support |
| C8.3 | Backup and restore verification | P1 | M | Ops | Add a restore check |
| C8.4 | MCP and golden suite | P2 | M | Backend/QA | Add 5 tasks |
| C8.5 | Security and privacy hardening | P1 | M | Security | Add a session test |

### <a id="c8-1"></a> C8.1 · Accessibility completion
`P1` · `M` · `Frontend/QA` · `#area:a11y` `#help wanted`

**One line:** Keyboard, screen reader, contrast, 200% zoom and RTL work across the main loop.
**Why:** Accessibility is not an add-on. It is a condition for a whole household to use the app.
**Build:**
- [ ] A keyboard path for Pip, the menu and the dashboard.
- [ ] ARIA labels for every icon button.
- [ ] Contrast in every theme.
- [ ] 200% zoom without overflow.
- [ ] A documented manual screen-reader check.

**How:**
1. Read `src/components/a11y/`, `src/lib/a11y-prefs.ts`, `e2e/a11y.spec.ts`.
2. Add an axe check for every new component.
3. Add a keyboard test to `e2e/a11y.spec.ts`.
4. Fix missing labels.
5. Update `docs/usability-test.he.md`.

**Test:**
- `npm run test:a11y`
- `npm run test:components`
- `npm run visual`

**Done when:**
- [ ] Every main screen passes axe with no serious or critical findings.
- [ ] The keyboard completes the path.
- [ ] 200% zoom has no horizontal scroll.

**First slice:** Add an ARIA label to a missing icon button.
**Out of scope:** a full external accessibility audit.

### <a id="c8-2"></a> C8.2 · PWA and mobile
`P1` · `M` · `Frontend` · `#area:platform`

**One line:** Penny installs from the phone, works offline for reading, and feels like an app.
**Why:** Most people check a balance on the phone. PWA is the cheap, private step before native.
**Build:**
- [ ] Install to the home screen.
- [ ] A read-only offline state.
- [ ] Mobile navigation and safe areas.
- [ ] Privacy mode on mobile.
- [ ] A quick lock and biometric unlock where available.
- [ ] Secure home access.

**How:**
1. Read `public/sw.js`, `public/offline.html`, `src/app/layout.tsx`, `src/server/remote-access/`.
2. Add a manifest and install support.
3. Add a read-only cache.
4. Add e2e tests in the mobile project.
5. Test on a real device.

**Test:**
- `npm run e2e` (mobile project)
- `npm run test:a11y`
- Manual iOS and Android check.

**Done when:**
- [ ] It installs from the browser.
- [ ] A read screen works without network.
- [ ] RTL does not break on mobile.

**First slice:** Add an install button when PWA is available.
**Out of scope:** a native store app, push notifications.

### <a id="c8-3"></a> C8.3 · Backup and restore verification
`P1` · `M` · `Ops` · `#area:trust` `#security`

**One line:** An untested backup is a guess. Once a month, run a real restore and report it.
**Why:** Penny keeps all the money in one file. Losing the file is losing the history.
**Build:**
- [ ] A scheduled restore check.
- [ ] A report with the last RTO and backup size.
- [ ] A redacted support bundle.
- [ ] A consented cloud-folder backup.
- [ ] An alert if the last backup is older than 48 hours.

**How:**
1. Read `scripts/restore-drill.mjs`, `scripts/backup.mjs`, `src/server/lib/portable-backup.ts`.
2. Add a restore check to the nightly CI.
3. Add a report to `src/app/settings/data/page.tsx`.
4. Add a backup-age alert.
5. Add `backup*`, `portable-backup*` and `restore-safety` tests.

**Test:**
- `npm run restore:drill`
- `npm run test:ops`
- `npm run test:security`

**Done when:**
- [ ] A real restore passes.
- [ ] Backup age is visible.
- [ ] The support bundle has no secrets.

**First slice:** Show backup age on the data screen.
**Out of scope:** forced cloud backup, a remote server.

### <a id="c8-4"></a> C8.4 · MCP and golden suite
`P2` · `M` · `Backend/QA` · `#area:trust` `#type:test`

**One line:** An AI agent can read the data, but only through defined tools, with evidence, and with no write.
**Why:** MCP is a strong advantage, but without a golden suite there is no way to know the choice is correct and not invented.
**Build:**
- [ ] 30 golden questions with required tools.
- [ ] A tool-selection test.
- [ ] A no-write-tool test.
- [ ] An evidence and numeric-accuracy test.
- [ ] An eval report at `/api/pip/eval`.

**How:**
1. Read `scripts/mcp.mjs`, `src/server/pip/`, `tests/pip-*.test.ts`.
2. Add 30 synthetic scenarios.
3. Add a planner test.
4. Add a verifier test.
5. Add a report in `src/app/settings/pip/page.tsx`.

**Test:**
- `npm run test:pip`
- `npm run test:security`
- `npm run qa:chaos` when relevant.

**Done when:**
- [ ] 30/30 pass.
- [ ] No write tool is exposed.
- [ ] An inaccurate answer falls back.

**First slice:** Add 5 golden questions with a test.
**Out of scope:** automatic writes, money movement.

### <a id="c8-5"></a> C8.5 · Security and privacy hardening
`P1` · `M` · `Security` · `#security` `#area:trust`

**One line:** Lock, sessions, keys and permissions are closed by default, and every exception is documented.
**Why:** Trust is the product. Without it there are no users and no contributors.
**Build:**
- [ ] Device session revocation.
- [ ] Permission tests for every route.
- [ ] Log redaction.
- [ ] CSRF, Host and proxy tests.
- [ ] Exceptions with an owner and an expiry.

**How:**
1. Read `src/proxy.ts`, `src/server/lib/security/`, `tests/security/`.
2. Add a test for every new route.
3. Add session revocation and a device check.
4. Add redaction.
5. Update `docs/qa/asvs-l2.md`.

**Test:**
- `npm run test:security`
- `npm run test:contract`
- `npm run e2e:p0`

**Done when:**
- [ ] Every new route is in the authz matrix.
- [ ] Session revocation works.
- [ ] No secrets in logs.

**First slice:** Add a permission test for an existing route.
**Out of scope:** an external penetration test, a secret server.

---

## Appendix: turning an epic into issues

1. Open a parent issue with `roadmap_epic.yml`.
2. Add 2-4 child issues with `roadmap_task.yml`.
3. Link each child to the parent with "Add sub-issue".
4. Add the parent to the Project, set Category, Priority, Size and Release.
5. Add `area:*` and `difficulty:*` labels.
6. Put the card's "first slice" in the first issue.
7. Link the PR with `Closes #<task>`.

**If you are not sure:** open a general issue and label it `help wanted`. A maintainer will split it.

