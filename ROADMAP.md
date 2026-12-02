# Roadmap 2027

**Status:** living document · **Updated:** 2026-12-02 · **Version:** 1.0
**Managed repo:** `Sergey-Bar/Penny` · **Example fork:** `IsraelShok/Penny`

> **One line:** Penny already connects banks, budgets, tracks pensions and answers money questions. The next step is to turn it from a place that shows numbers into a place that helps a household decide, with a community that can build it with us.

> **Do not read everything.** Pick a lane below. Every card is one task you can take.

---

## 1. TL;DR - three lanes

| You have | Do this | Start here |
|---|---|---|
| 15 minutes | Pick a `good first issue`, read the file, run one test | [GOOD-FIRST-ISSUES](docs/roadmap/GOOD-FIRST-ISSUES.md) |
| One evening | Pick a `P1` feature, open an Issue with the template, write a 5-line plan | [ISSUE-PROJECTS](docs/roadmap/ISSUE-PROJECTS.md) |
| A weekend | Take one epic, split it into 3 tasks, open your first PR | [CONTRIBUTOR-PLAYBOOK](docs/roadmap/CONTRIBUTOR-PLAYBOOK.md) |
| Maintainer | Run the 15-minute weekly sync, update statuses, choose the next 3 things | Section 8 below |

**Iron rule:** no more than 3 open tasks per person. One in progress. The rest wait.

---

## 2. How the roadmap works

| Layer | What it is | What it is not |
|---|---|---|
| GitHub Issues | Source of truth for tasks, discussion, owner, PR link | Not the visual board |
| GitHub Projects | Status, priority, category, size, release view | Not the text source of truth |
| ROADMAP.md | Narrative, order and instructions | Not daily status tracking |
| CHANGELOG.md | What actually shipped | Not a plan |

**One rule:** epic = parent Issue. Task = child Issue. PR = one task. If a PR does two things, split it.

**Status is not written in this document.** Status lives in the Project. This document is updated at releases or once a quarter.

---

## 3. Current state

**Version:** `1.1.0` (2026-12-02).

**Already strong:**
- 18 Israeli banks and card companies, file import, OFX, smart sheets.
- Budgets, envelopes, cash flow, forecast, recurring charges, planned items.
- Pension, study funds, investments, real estate, car, loans and mortgage.
- Tax tools, credit points, loss offset, rights, insurance, emergency fund.
- Pip, Telegram, remote access, backup, app lock, read-only MCP.
- Full Hebrew RTL, English, accessibility, privacy mode.

**Missing for 10/10:**
- A real Israeli tax center: capital gains, dividends, withholding, "what if I sell".
- Pension as a separate asset layer: liquidity, lock-in, impact on FIRE and net worth.
- Manual investments without a ticker, commodities, dividends and share splits.
- Retirement planning with Monte Carlo, life events and exit points.
- Daily analytics: payees, accounts, anomalies, smart calendar.
- Tag-based budgeting, safe-to-spend, quiet alerts.
- Outside contributors: 10 starter issues, bilingual guide, Issue templates, Project sync.
- Accessibility, PWA, backup verification and test coverage in money paths.

**Why this is a 10/10 roadmap:**
- 59 epics: 29 foundational, 14 life-stage and 16 engineering epics, each with a starting file, a test command and 3 "done" conditions.
- Every epic is split into 2-4 child issues, and every child is one PR.
- One source of truth for Status: the Project. One narrative: this document.
- 24 real starter tasks, each with a file and a test, not "ideas".
- Success measures, anti-goals, and privacy and security rules.
- Hebrew and English, RTL, and every number has a source or an as-of date.

---

## 4. Market patterns adapted to Israel

A direction table, not a copy. Each row is a general product pattern, and the Israeli column is what we actually need.

| Pattern | What is relevant | Israeli adaptation | Decision |
|---|---|---|---|
| Pension as a separate asset | Pension is not another portfolio | Provident, study fund, manager insurance, annuity vs lump sum, age 67, lock-in and liquidity | Deepen |
| Dividend and split tracking | A real portfolio needs corporate actions | 25% dividend tax, foreign withholding, split-adjusted cost basis, FX rate | Build |
| Commodities as an asset | Gold, silver, platinum | Physical quantity, source price, tax depends on the case, no advice | Build small |
| Retirement planning | Cash flow, scenarios, Monte Carlo | Retirement age, annuity, withdrawal, National Insurance, bridge to 67 | Deepen |
| Tax and capital gains | Tax by year, residency, account type | 25% real gain, 30% substantial shareholder, surtax, 1320/1325, 867, 135 | Build |
| Life events and milestones | Marriage, children, car, home, discharge | Bonus, reserves, purchase, mortgage, birth, aliyah | Deepen |
| Payee analysis | Who actually receives the money | Israeli chains, Hebrew names, aliases, duplicate merge | Build |
| Calendar and bill forecast | What leaves and when | Standing orders, instalments, arnona, building fees, holidays, Shabbat | Deepen |
| Anomaly insights | "Something changed" | Vacations, holidays, card billing cycle, price increase | Deepen |
| Financial health score | One picture, not a judgment | Emergency fund, overdraft, pension fees, duplicate insurance, rights | Deepen |
| Custom investments | What has no ticker | Pension funds, study funds, T-bills, private deals | Deepen |
| Recurring in cash flow | Commitments are not one-off spending | Standing orders, instalments, subscriptions, insurance | Deepen |
| Account analytics | Money in and out per account | Multiple banks, FX, internal transfers | Build |
| Category drill-down | The "where did the money go" question | Parent and child categories, Hebrew, colours | Deepen |
| Portfolio analytics | Concentration, exposure, performance | ILS and FX exposure, sectors, top gainers and losers | Deepen |
| Tag-based budgeting | Need, Want, Save | 50/30/20, household tags, budget by tag | Build |
| Financial goals | Short and long term | Car, down payment, vacation, emergency fund | Deepen |
| Mobile app | Access from the phone | PWA first, native later, secure home access | Deepen |

**What we do not copy:** competitor names, prose, proprietary structures or marketing promises.

---

## 5. Release lanes

| Release | Window | Theme | Epics |
|---|---|---|---|
| v1.2 | 30 days | Trust and contributors | C1.1, C1.2, C1.3, C1.4, C8.1, C8.3, C6.1 foundation |
| v1.3 | 90 days | Israeli depth | C2.2, C5.1, C5.2, C5.3, C6.1 full, C6.2, C7.1 |
| v1.4 | 180 days | Daily habit | C3.1, C3.3, C4.1, C4.2, C2.1, C2.3 |
| v1.5 | 270 days | Life stages, part 1 | L1, L2, L3, L5, L6, L9, L12 |
| v1.6 | 360 days | Life stages, part 2 | L4, L7, L8, L10, L11, L13, L14 |
| v2.0 | Later | One-stop shop | C2.4, C3.2, C5.4, C7.2, C7.3, C8.2, C8.4, C8.5 |

**Engineering lanes:** E1, E2, E4, E6, E11 in v1.2; E3, E5, E7, E8, E10, E14 in v1.3; E9, E12, E13, E15, E16 in v1.4.

**Timing rule:** a release does not close because the date arrived. It closes when "done" is true.

### 5.1 Epic dependencies

| Epic | Depends on | Why |
|---|---|---|
| C6.1 Tax center | C5.1, C5.2, C5.3 | Tax needs assets, lots, dividends and pension treatment |
| C5.3 Dividends and splits | C5.2 | A corporate action needs a manual or existing holding |
| C6.2 Forms and refunds | C6.1 | Same tax profile and sources |
| C7.1 Retirement planner | C5.1 | FIRE and retirement depend on liquid vs locked wealth |
| C7.2 Life events | C7.1 | An event changes a projection and cash flow |
| C4.3 Shared goals | C3.1, C4.1, C4.2 | A goal needs available balance, tags and envelopes |
| C8.4 MCP golden suite | C8.5, C6.1 | Read tools need security and tax evidence |
| C8.2 PWA | C8.1 | Mobile does not ship before basic accessibility |

---

## 6. 10/10 rules

### Definition of Ready - an Issue can start
- [ ] One sentence: what the user can do that they cannot do today.
- [ ] A precise starting file or module.
- [ ] At least one way to test it.
- [ ] 2-3 "done when" conditions.
- [ ] A size. If `L` or larger, split it.
- [ ] No open dependency, or it is named.
- [ ] Tax, pension or rights: an official source and a year.

### Definition of Done - a PR can merge
- [ ] `npm run qa:all` is green.
- [ ] New logic has a Vitest test.
- [ ] New component has a component test, empty state, keyboard and axe.
- [ ] New route is declared in `tests/fixtures/route-policy.ts` and OpenAPI is updated.
- [ ] New migration has a migration test and backup check.
- [ ] Copy is in `he.json` and `en.json`.
- [ ] Screenshots in Hebrew and English, light and dark, if there is UI.
- [ ] No real bank data, passwords, account numbers or tokens.
- [ ] Small PR, one concern, linked to the Issue.

### Privacy and safety
- Anything that leaves the machine is opt-in and off by default.
- No tax, investment or insurance advice. Show the calculation, assumptions and source.
- Every number has an as-of date, a formula or a source.
- Changes to trust, crypto, backup or migration paths need an extra review.

### Language
- Hebrew first, full RTL. English at the same level.
- No competitor names in the product.
- UI copy does not use the product name.
- No em dash in code, commits or docs. Use a regular hyphen.

---

## 7. Categories at a glance

| Category | The question it answers | Epics | Details |
|---|---|---|---|
| 1. Community and contribution | How to join, how to help, how not to get lost | C1.1-C1.4 | [Details](docs/roadmap/FEATURES.en.md#category-1) |
| 2. Connections and data | Banks, pension, import, sync | C2.1-C2.4 | [Details](docs/roadmap/FEATURES.en.md#category-2) |
| 3. Daily cash flow | What is left, what is due, what changed | C3.1-C3.3 | [Details](docs/roadmap/FEATURES.en.md#category-3) |
| 4. Budget and goals | What is safe to spend, where money goes | C4.1-C4.3 | [Details](docs/roadmap/FEATURES.en.md#category-4) |
| 5. Wealth, pension and investments | All assets, including locked ones | C5.1-C5.4 | [Details](docs/roadmap/FEATURES.en.md#category-5) |
| 6. Tax, rights and insurance | What I am owed, what I pay, what is duplicated | C6.1-C6.3 | [Details](docs/roadmap/FEATURES.en.md#category-6) |
| 7. Life planning | Retirement, events, home, mortgage | C7.1-C7.3 | [Details](docs/roadmap/FEATURES.en.md#category-7) |
| 8. Trust, accessibility and platforms | Backup, security, accessibility, mobile, MCP | C8.1-C8.5 | [Details](docs/roadmap/FEATURES.en.md#category-8) |

**Priority order:**
- `P0` = now. Blocks contributors or trust.
- `P1` = next 90 days. Israeli depth.
- `P2` = later. Expansion.
- `P3` = idea. Not planned, not labelled.

---

## 7.5 Life stages and 360 coverage

The foundational epics cover the product. The life-stage layer covers the household, from birth to estate. The full gap register, competitive parity table and epic cards are in [LIFE-STAGES.md](docs/roadmap/LIFE-STAGES.md).

| Stage | Age | What Penny must answer | Epic |
|---|---|---|---|
| Birth and childhood | 0-12 | Child savings, allowance, education, childcare, cover, rights | L1 |
| Teens and first money | 13-18 | First account, card, allowance, saving, scams | L1 |
| Service and first career | 18-27 | Soldier pay, release grant, study fund, first job, tax coordination | L2, L3 |
| Couple and family | 25-40 | Joint or separate, wedding, birth, parental leave, childcare, insurance | L5 |
| Home purchase | 30-45 | Equity, purchase tax, mortgage, closing costs, renovation, ownership costs | L6 |
| Peak career and family | 35-55 | Payslip, equity, self-employed, side income, education, debt, tax | L3, L4, L8, L10 |
| Pre-retirement | 55-67 | Retirement gap, fees, annuity, bridge to 67, sequence risk, LTC | L11 |
| Retirement | 67-80 | Income sources, National Insurance, withdrawal order, tax, health | L11 |
| Late life | 80+ | Care, guardianship, power of attorney, digital legacy, funeral | L11, L12 |
| Death and inheritance | Any | Will, beneficiaries, probate, inherited assets, digital closure | L11, L12 |
| Cross-life shocks | Any | Job loss, divorce, illness, reserves, market crash, fraud | L9, L13 |
| Business and mixed household | Any | Business or personal, tax reserve, pension, concentration | L4, L14 |

### Life-stage epics at a glance

| Epic | Focus | Priority | Release |
|---|---|---|---|
| L1 | Child and teen money hub | P1 | v1.5 |
| L2 | Service and first career transition | P1 | v1.5 |
| L3 | Payslip and employee benefits decoder | P1 | v1.5 |
| L4 | Self-employed and equity cockpit | P1 | v1.6 |
| L5 | Couple and family formation | P1 | v1.5 |
| L6 | Home purchase and mortgage cockpit | P1 | v1.5 |
| L7 | Property investment, sale and renewal | P2 | v1.6 |
| L8 | Full wealth and alternatives | P1 | v1.6 |
| L9 | Protection, debt and resilience | P1 | v1.5 |
| L10 | Tax lifecycle and rights engine | P1 | v1.6 |
| L11 | Estate, late life and long-term care | P1 | v1.6 |
| L12 | Family document vault | P1 | v1.5 |
| L13 | Life-stage coaching and scenarios | P1 | v1.6 |
| L14 | Cash, FX and wallet 360 | P2 | v1.6 |

**No over-engineering rules:**
- Build the decision layer, not the transaction layer.
- Integrate or import, do not custody.
- Calculate and explain, do not advise.
- Use a checklist and a document vault for legal and estate events.
- No licence assumption. If a feature needs a financial licence, an open banking API or a direct connection to every provider, replace it with an import, a local connector, manual entry or a checklist.

---

## 7.6 Engineering and product quality

The product map says what a household needs. The engineering map says how to make it correct, fast, secure, observable and shippable. The full gap register and cards are in [ENGINEERING.md](docs/roadmap/ENGINEERING.md).

| Epic | Focus | Priority |
|---|---|---|
| E1 | Backend contracts and validation | P0 |
| E2 | Database, migrations and data integrity | P0 |
| E3 | Sync, import and connector reliability | P1 |
| E4 | Security, keys and process isolation | P0 |
| E5 | Performance and scale | P1 |
| E6 | Test pyramid and quality gates | P0 |
| E7 | Frontend foundation and design system | P1 |
| E8 | Frontend data, state and offline | P1 |
| E9 | Mobile, PWA and desktop | P1 |
| E10 | Observability, diagnostics and support | P1 |
| E11 | Release, supply chain and updates | P0 |
| E12 | Docs, ADRs and developer experience | P1 |
| E13 | UX polish, onboarding and error recovery | P1 |
| E14 | Accessibility and i18n | P1 |
| E15 | Import, export and interoperability | P1 |
| E16 | Architecture and local connector SDK | P2 |

**MVP OP in one line:** install in under 5 minutes, work offline, lose no data, meet p95 budgets at 36k rows, keep secrets out of disk, pass accessibility, keep 0 flaky P0, and ship a signed reversible release. No microservices, no cloud database, no licence.

---

## 8. How we maintain it: Issues and Projects

**Decision:** local first, GitHub as a mirror.
- **`docs/roadmap/roadmap.json`** is the local source of truth. Status, priority, size, release and GitHub links.
- **`docs/roadmap/board.html`** is the local board. It works offline, with no server, account, licence or API key.
- **`docs/roadmap/BOARD.md`** is the same board in Markdown.
- **GitHub Issues** are the public discussion and PR mirror.
- **GitHub Projects** is the public view when the API is available.
- **ROADMAP.md** is the narrative. It does not change on every status update.

**Why local first:** an open source, local-first product should not depend on a financial licence, an open banking API or a GitHub rate limit to plan its work.

**Structure:**
1. One local item per epic or task in `roadmap.json`.
2. Regenerate the board with `node docs/roadmap/tools/build-board.mjs`.
3. One parent Issue per epic, labelled `roadmap` and `type:epic`.
4. 2-4 child issues per epic, each one PR.
5. One public Project called `Penny Roadmap`, when available.
6. Fields: Status, Category, Priority, Size, Difficulty, Skill, Life stage, Release, Official source.
7. 9 views: Roadmap, Board, Good First, Help Wanted, By Category, By Life Stage, My Work, Blocked, Recently Done.
8. Milestones: v1.2, v1.3, v1.4, v1.5, v1.6, v2.0.

**Full guide:** [ISSUE-PROJECTS](docs/roadmap/ISSUE-PROJECTS.md) and [local board](docs/roadmap/board.html).

---

## 9. How to join

### Code path
1. Pick an Issue labelled `good first issue` or `help wanted`.
2. Comment "I will take this" with a 3-line plan.
3. Fork, clone, `npm install`, `npm run demo`.
4. Branch: `feat/<issue>-slug`, `fix/<issue>-slug`, `docs/<issue>-slug`.
5. Implement, write the test, run `npm run test:changed`.
6. Before PR: `npm run qa:all`. If you touched P0: `npm run e2e:p0`.
7. Open a PR with the template, link `Closes #123`, add screenshots.
8. Review, CI, merge. A maintainer handles the release.

### Non-code path
- Test on Windows, Mac, Linux and mobile.
- Translate Hebrew and English, review RTL.
- Add synthetic bank fixtures, never real data.
- Research official sources for tax, pension and rights, with year and link.
- Accessibility: keyboard, screen reader, contrast.
- Triage: reproduce bugs, label, close duplicates.
- Docs: guides, screenshots, FAQ.

### Response promise
- A maintainer answers a claim within 3 business days.
- A PR gets a first response within 3 business days.
- An Issue with no progress for 14 days returns to Ready, with no shame.

**Full guide:** [CONTRIBUTOR-PLAYBOOK](docs/roadmap/CONTRIBUTOR-PLAYBOOK.md).

---

## 10. Success measures

| Measure | Target | How |
|---|---|---|
| Time to a money answer | Under 10 seconds | Today flow measurement |
| Connection coverage | 100% of the documented banks, with a beta badge | `docs/connections.md` |
| Number accuracy | 0 unresolved mismatches | integrity report |
| Time to first review | Under 3 business days | Projects |
| New contributors | 10 starter issues, 5 completed per quarter | Issues |
| Accessibility | 0 serious/critical axe findings | `npm run test:a11y` |
| Backup | Successful restore, documented RTO | `npm run restore:drill` |
| Trust | 0 secrets in logs or support bundles | `npm run test:security` |

---

## 11. What we are not building now

- Money movement, trading, bill payment, credit applications.
- Tax, investment or insurance advice.
- A licensed aggregator, an open banking API dependency, or a direct connection to every bank, pension provider, insurer or investment house.
- A hosted data warehouse or cloud database.
- A social comparison layer or user ranking.
- A promise of every bank or every pension product.
- Gamification, streaks or shaming.

---

## 12. Links

- [Local board, offline](docs/roadmap/board.html)
- [Local roadmap data](docs/roadmap/roadmap.json)
- [Engineering and product quality](docs/roadmap/ENGINEERING.md)
- [Life stages and 360 coverage](docs/roadmap/LIFE-STAGES.md)
- [Foundational epics in English](docs/roadmap/FEATURES.en.md)
- [Foundational epics in Hebrew](docs/roadmap/FEATURES.he.md)
- [Hebrew roadmap](ROADMAP.he.md)
- [Issue and Project guide](docs/roadmap/ISSUE-PROJECTS.md)
- [Contributor playbook](docs/roadmap/CONTRIBUTOR-PLAYBOOK.md)
- [18 starter tasks](docs/roadmap/GOOD-FIRST-ISSUES.md)
- [Epic template](.github/ISSUE_TEMPLATE/roadmap_epic.yml)
- [Task template](.github/ISSUE_TEMPLATE/roadmap_task.yml)
- [Testing](docs/testing.md)
- [P0 journeys](docs/qa/p0-flows.md)
- [GitHub settings](docs/qa/github-settings.md)
