# Life stages and 360 coverage

**Status:** living document · **Updated:** 2026-12-02 · **Version:** 1.0
**Canonical roadmap:** [ROADMAP.md](../../ROADMAP.md)

> **One line:** Penny is a local-first, Israeli-only financial platform for the whole household, from birth to estate. The goal is not to copy every app. The goal is to cover every necessary decision, with evidence, without turning into a bank, an insurer, a broker or a law firm.

> **Rule:** If a feature does not improve a decision, do not build it. If a rare event needs a legal act, build a checklist and a document vault. We do not assume a financial licence, an open banking API, or a universal provider connection.

---

## 1. The 360 promise

A household should be able to start at any life stage and get four things:

1. **What matters now.** A short checklist for the stage, not a generic dashboard.
2. **The full picture.** Cash, bank, cards, loans, pension, study fund, insurance, investments, property, other assets and documents.
3. **The next decision.** A calculator or scenario with assumptions and a source.
4. **The proof.** Every number has an as-of date, a formula or an official source.

**What makes this different:** local-first data, Israeli life-stage depth, household collaboration, evidence, and an open community. Not product sales, not advice, not custody.

---

## 2. Life-stage map

| Stage | Age | The questions that matter | Products and events | Today | New epics |
|---|---|---|---|---|---|
| Birth and childhood | 0-12 | Are we saving for the child? What does childcare cost? Are we covered? What rights do we have? | Child savings, custodial account, education fund, child allowance, health cover, childcare, school | Partial: goals, insurance, benefits calculator | L1 |
| Teens and first money | 13-18 | Allowance? First account and card? How to save? How to avoid scams? | Teen account, debit card, savings, first job, digital wallet | Missing: teen mode, allowance, scam checklist | L1 |
| Service and first career | 18-27 | Soldier pay, release grant, study fund, first job, tax coordination, tuition, rent | Release grant, study fund, student loan, first payslip, first pension, emergency fund | Partial: pension, study fund, net/gross, budget | L2, L3 |
| Couple and family | 25-40 | Joint or separate? Wedding, birth, parental leave, childcare, school, insurance | Joint account, wedding, birth grant, parental leave, child benefit, childcare, school, family insurance | Partial: household profiles, shared budget, insurance | L5 |
| Home purchase | 30-45 | Can we afford it? Purchase tax? Mortgage mix? Closing costs? Renovation? | Equity, purchase tax, mortgage, lawyer, inspection, renovation, arnona, vaad bayit, home and mortgage-life insurance | Partial: mortgage calculator, rent vs buy, property tracking | L6 |
| Peak career and family | 35-55 | Salary, bonus, RSU or options, self-employed income, side income, education, debt, tax | Payslip, equity, business, pension, study fund, insurance, debt, education fund | Partial: business report, pension, investments, tax tools | L3, L4, L8, L10 |
| Pre-retirement | 55-67 | Retirement gap? Fees? Annuity or lump sum? Bridge to 67? Sequence risk? Downsizing? | Pension, provident, study fund, investments, home, LTC, health | Partial: FI, lifetime model, pension tools, annuity calculator | L11 |
| Retirement | 67-80 | Income sources? National Insurance? Withdrawal order? Tax? Health? LTC? Rental income? | Pension annuity, National Insurance, investments, rental, LTC, health | Partial: pension, lifetime model, income categories | L11 |
| Late life | 80+ | Care? Guardianship? Power of attorney? Digital legacy? Funeral? | LTC, home care, guardianship, power of attorney, will, funeral | Missing: care and legal readiness | L11, L12 |
| Death and inheritance | Any | Will? Beneficiaries? Probate? Capital gains? Inherited assets? Digital closure? | Will, probate, inheritance, capital gains, gifts, charity | Missing: estate readiness | L11, L12 |
| Cross-life shocks | Any | Job loss, divorce, illness, disability, reserves, market crash, fraud, relocation | Emergency fund, insurance, debt, rights, legal, tax | Partial: emergency fund, insurance, benefits, credit score | L9, L13 |
| Business and mixed household | Any | Business or personal? Tax reserve? Pension? Income concentration? | Business account, VAT, advance tax, pension, insurance | Partial: business share and report | L4, L14 |

---

## 3. Gap register

Status key: **Covered** is good today. **Deepen** exists but is not enough. **Build** is missing. **Import** means the user supplies a file or manual data. **Local connector** means user-run automation on the user's machine. **Checklist** means a guided action with no automated regulated act. **Skip** is not necessary now or would be over-engineering.

### The no-licence rule

Penny is open source and local-first. It will not depend on a financial licence, an open banking API, or a direct connection to every bank, pension provider, insurer or investment house.

- **Data enters one of three ways:** a local connector on the user's machine, a file import, or manual entry.
- **Credentials never leave the device.** No cloud aggregator, no API key, no custody.
- **No licensed act.** We do not move money, open products, transfer pensions, sell insurance, file tax or draft a will.
- **No universal connection promise.** A provider can break. The user can always import a file or enter data manually.
- **Community-maintained connectors.** A broken connector is a normal maintenance task, not a blocked roadmap.
- **Portable by default.** Export, wipe and restore for every new table.

If an epic needs a licence to work, rewrite it as an import, a local connector, manual entry or a checklist before it enters the roadmap.

### Birth and childhood

| Gap | Today | Decision | Epic |
|---|---|---|---|
| Track savings for each child, including a national child savings plan | Partial: benefits calculator only | Build | L1 |
| Custodial or guardian account for a child | Missing | Build | L1 |
| Education fund goal and monthly contribution | Partial: generic goals | Deepen | L1 |
| Child allowance and birth grant forecast | Missing | Build | L1 |
| Childcare and school cost budget with annual view | Missing | Build | L1 |
| Child health cover and family insurance review | Partial: insurance list | Deepen | L1, L9 |
| Child disability and special rights | Missing | Build checklist | L1, L10 |
| Guardian view and permissions for a child's money | Missing | Build | L1, L12 |

### Teens and first money

| Gap | Today | Decision | Epic |
|---|---|---|---|
| Teen account and debit card tracking | Missing | Build | L1 |
| Allowance, chores and first income | Partial: manual transactions | Build | L1 |
| First savings goal and compound interest explainer | Partial: goals and kids calculator | Deepen | L1 |
| Scam, phishing and digital safety checklist | Missing | Build | L1, L9 |
| First payslip and tax basics for a teen | Partial: net/gross | Deepen | L1, L3 |
| First car, license and travel budget | Partial: car cost, goals | Deepen | L1 |

### Service and first career

| Gap | Today | Decision | Epic |
|---|---|---|---|
| Soldier pay, allowances and service rights | Missing | Build | L2 |
| Release grant and eligible uses | Partial: benefits check | Deepen | L2, L10 |
| Study fund for soldiers and students | Partial: study fund tracking | Deepen | L2 |
| First job payslip decoder | Partial: net/gross calculator | Build | L3 |
| Tax coordination between jobs | Missing | Build | L3 |
| Student loan and tuition plan | Missing | Build | L2 |
| Rent, roommates and shared costs | Partial: rent category, splits | Deepen | L2, L5 |
| First pension and default fund choice | Partial: pension tools | Deepen | L2 |
| Emergency fund for a first job | Partial: calculator | Deepen | L9 |

### Couple and family

| Gap | Today | Decision | Epic |
|---|---|---|---|
| Joint, separate or hybrid money model | Partial: household profiles | Build | L5 |
| Shared budget, permissions and goals | Partial: shared household | Deepen | L5 |
| Wedding budget and costs | Missing | Build | L5 |
| Birth, parental leave and birth grant | Missing | Build | L5, L10 |
| Child benefit and childcare | Partial: benefits calculator | Deepen | L5, L10 |
| School and education costs | Missing | Build | L1, L5 |
| Family insurance review | Partial: insurance list | Deepen | L5, L9 |
| Divorce and single-parent financial reset | Missing | Build checklist | L5 |
| Financial agreement or prenup document | Missing | Build vault entry | L5, L12 |
| Who paid and fair split between partners | Partial: splits | Deepen | L5 |

### Home purchase

| Gap | Today | Decision | Epic |
|---|---|---|---|
| Full affordability and purchase journey | Partial: mortgage and rent vs buy | Build | L6 |
| Purchase tax and closing costs | Partial: calculators | Deepen | L6 |
| Mortgage mix, LTV and stress test | Partial: mortgage calculator | Deepen | L6 |
| Prepay versus invest and refinance | Partial: calculator | Deepen | L6 |
| Contractor guarantees and payment schedule | Missing | Build | L6 |
| Arnona, vaad bayit and ownership costs | Partial: recurring charges | Deepen | L6 |
| Home and mortgage-life insurance | Partial: insurance | Deepen | L6, L9 |
| Rent versus buy with full ownership costs | Partial: calculator | Deepen | L6 |

### Peak career and family

| Gap | Today | Decision | Epic |
|---|---|---|---|
| RSU, options and employee equity | Missing | Build | L4 |
| Concentration in employer stock | Missing | Build | L4, L8 |
| Self-employed VAT and advance tax | Partial: business report | Build | L4, L10 |
| Tax reserve for self-employed | Partial: business view | Deepen | L4 |
| Pension and study fund for self-employed | Partial: pension tools | Deepen | L4 |
| Side income and irregular income | Partial: income categories | Deepen | L3, L4 |
| Foreign income and foreign accounts | Partial: manual accounts | Build | L8, L10 |
| Aliyah, relocation and tax residency | Missing | Build checklist | L4, L10 |
| Business failure and debt restructuring | Missing | Build checklist | L4, L9 |
| Severance and job change | Partial: calculator | Deepen | L3 |
| Education funding for children | Missing | Build | L1, L5 |
| Salary and benefits benchmark | Missing | Skip: no reliable local data | None |

### Pre-retirement

| Gap | Today | Decision | Epic |
|---|---|---|---|
| Retirement gap with ranges | Partial: FI and lifetime model | Deepen | L11 |
| Pension fee review | Partial: fee tools | Deepen | L11 |
| Investment track choice | Partial: calculator | Deepen | L11 |
| Annuity versus lump sum | Partial: calculator | Deepen | L11 |
| Bridge to age 67 | Partial: calculator | Deepen | L11 |
| Sequence risk and withdrawal order | Missing | Build | L11 |
| Downsizing and housing in retirement | Missing | Build | L11 |
| Long-term care and health costs | Missing | Build checklist | L11 |
| Beneficiary review | Missing | Build | L11, L12 |
| Early retirement and FIRE | Partial: FI | Deepen | L11, L13 |

### Retirement

| Gap | Today | Decision | Epic |
|---|---|---|---|
| Income calendar from all sources | Partial: pension and income | Build | L11 |
| National Insurance income | Missing | Build | L11, L10 |
| Withdrawal order and tax | Missing | Build | L11, L10 |
| Rental income in retirement | Missing | Build | L7, L11 |
| Health and long-term care funding | Missing | Build checklist | L11 |
| Gifts and family support | Missing | Build checklist | L11, L12 |
| Reverse mortgage | Missing | Skip: regulated product | None |
| Fraud and scam protection | Missing | Build | L9 |

### Late life and estate

| Gap | Today | Decision | Epic |
|---|---|---|---|
| Will and probate checklist | Missing | Build | L11 |
| Beneficiary review across products | Missing | Build | L11, L12 |
| Power of attorney and guardianship | Missing | Build checklist | L11, L12 |
| Digital legacy and account closure | Missing | Build checklist | L11, L12 |
| Funeral and burial costs | Missing | Build checklist | L11 |
| Estate inventory | Partial: family document | Deepen | L11, L12 |
| Death of spouse and widowhood | Missing | Build checklist | L11 |
| Aging parents and care coordination | Missing | Build checklist | L11 |
| Windfall, inheritance and sudden wealth | Missing | Build checklist | L8, L11 |
| Inherited assets and cost basis | Missing | Build | L11, L10 |
| Family transfers and gifts | Missing | Build checklist | L11, L12 |

### Cross-life shocks and daily money

| Gap | Today | Decision | Epic |
|---|---|---|---|
| Emergency fund and liquidity ladder | Partial: calculator | Deepen | L9 |
| Income shock and job loss | Partial: forecast | Deepen | L9, L13 |
| Market crash and sequence risk | Partial: scenarios | Deepen | L9, L13 |
| Unemployment rights and retraining | Partial: benefits | Deepen | L10 |
| Debt cockpit across overdraft, cards, loans and mortgage | Partial: loans and credit score | Build | L9 |
| Insurance gaps and duplicates | Partial: insurance list | Deepen | L9 |
| Fraud, phishing and unauthorized charges | Missing | Build | L9 |
| Rights and benefits engine | Partial: calculators | Deepen | L10 |
| Tax lifecycle and annual checklist | Partial: tax tools | Deepen | L10 |
| Family document vault | Partial: family document | Build | L12 |
| Life-stage coaching and what-if scenarios | Partial: journey and FI | Deepen | L13 |
| Payee and merchant intelligence | Partial: payees API | Deepen | L9 |
| Account analytics and money in and out | Partial: account pages | Deepen | C3.1 |
| Cash and foreign currency wallet | Partial: cash and FX | Deepen | L14 |
| Household collaboration and permissions | Partial: profiles | Deepen | L5 |
| Mobile and offline access | Partial: PWA and remote access | Deepen | C8.2 |
| Open banking coverage | Partial: 18 providers and files | Deepen | C2.1 |
| Data quality and confidence | Partial: confidence and review | Deepen | C2.3 |

---

## 4. Competitive parity: what to take, what to skip

This is a pattern table, not a copy of any product. The goal is parity where it improves a decision, and a clear no where it would turn Penny into a licensed seller.

| Market pattern | What users expect | Penny plan | Decision |
|---|---|---|---|
| Bank and card aggregation | One place for every account | 18 providers, files, imports, confidence and health states | Deepen |
| Open banking licence and consent | Regulated read-only connection | We do not assume a licence. Use a local connector or import, and never custody a cloud password | Local connector + import |
| Pension clearing house | One click for all pension products | Parser plus guided import, fees, tracks, beneficiaries | Build C2.2, L11 |
| Insurance data from the national hub | All policies in one view | Import the user's own report or use a local connector, then map cover, gaps, renewals and claims | Import + local connector, L9 |
| Net worth across assets | Cash, pension, property, investments, crypto, RSU | Full asset taxonomy, liquidity, evidence | Build L8 |
| Real estate valuation | A current value for the home | Index-based estimate with method, month and confidence | Build L7 |
| Rental management | Rent, expenses, vacancy, tenant | Track yield and costs; no property management | Build L7 |
| Fee analysis | Am I overpaying? | Fees versus market, with source and impact | Deepen L9 |
| Retirement simulator | Will I have enough? | Range, scenarios, tax, bridge to 67, withdrawal order | Build L11 |
| Goals with success probability | Will I reach this goal? | Goal feasibility with monthly saving and scenario | Deepen C4.3, L13 |
| What-if scenarios | What changes if I buy, retire or change job? | Scenario engine with visible assumptions | Build L13 |
| AI assistant | Ask my money a question | Pip with evidence, read-only, deterministic fallback | Covered, deepen L13 |
| Monthly report | A summary without opening the app | In-app, Telegram, optional export | Deepen |
| Couple and family sharing | Shared and separate money | Roles, permissions, shared goals, fair split | Deepen L5 |
| Cash and foreign currency | Wallet plus FX | Cash, FX, travel, exchange-rate evidence | Build L14 |
| Excel and full export | Take my data out | Full export, wipe, restore | Covered |
| Manual and offline mode | No bank connection | Manual entry, import, local-first | Covered |
| Mobile app | Use it on the phone | PWA first, native later | Deepen C8.2 |
| Community and education | Learn with others | Life-stage checklists and guides, not a social feed | Build L13 |
| Pension enrollment and transfer | Move or open a pension product | A licensed process we do not own. Show the checklist and official links; no transfer | Checklist |
| Insurance purchase and claims | Buy a policy or file a claim | A licensed process we do not own. Track the policy and claim status; no sale | Checklist |
| B2B employer pension platform | Employer-managed enrollment | Not consumer; skip | Skip |
| Round-ups and dynamic savings | Save automatically from spending | Skip: behavior, not core | Skip |
| Human adviser marketplace | Talk to a person | Link to official processes and licensed professionals | Skip |
| Product sales and credit offers | Get a better product | No sales, no ranking, no hidden commission | Skip |
| Robo-advisory | Tell me what to buy | Calculator and trade-off, not advice | Skip |
| Tax filing | File for me | Checklist, estimate and export, not filing | Skip |
| Legal service | Write my will | Checklist and document vault, not legal drafting | Skip |
| Full bookkeeping | Run my business | Business share and tax reserve, not a ledger | Skip |
| Social comparison | How do I compare? | No ranking, no shaming, no social feed | Skip |
| Reverse mortgage | Unlock home equity | Link to a licensed provider later, no product | Skip |

### External roadmap coverage

Every relevant item from the external product roadmap that we reviewed is mapped below. Items that are already strong are marked Covered. Items that are not relevant or would be over-engineering are marked Skip.

| External item | Penny decision | Where |
|---|---|---|
| Pension as a separate asset type | Deepen | C5.1, L11 |
| Dividends and share splits | Build | C5.3, L8 |
| Commodities as an asset type | Build small | C5.2, L8 |
| Retirement planning | Deepen | C7.1, L11 |
| Tax and capital gains management | Build | C6.1, L10 |
| Financial milestones and life events | Deepen | C7.2, L13 |
| Payee analysis and top payees | Deepen | L9 merchant intelligence sub-task |
| Dashboard enhancements | Covered, deepen | C3.1, L13 |
| Transaction anomaly insights | Deepen | C3.3, L9 |
| Financial health score | Deepen | L13 |
| Custom investments without a ticker | Deepen | C5.2, L8 |
| Recurring payments in the balance trend | Deepen | C4.3, L11 |
| Calendar view | Deepen | C3.2 |
| Accounts analytics | Deepen | C3.1 |
| Drill-down subcategories | Covered | C3.3 |
| Portfolio analytics | Deepen | C5.4, L8 |
| Trash and restore | Covered | C8.3 |
| Split descriptions | Covered | C3.1 |
| Advanced split and link | Covered | Existing flow matches |
| Transfer and payment matching | Covered | Existing flow matches |
| Rich budgeting | Deepen | C4.2 |
| Financial goals | Deepen | C4.3 |
| Self-hosting | Covered | Existing self-host docs |
| Tag analysis widget | Build | C4.1 |
| Tag-based budgeting | Build | C4.1 |
| Native mobile | Deepen, PWA first | C8.2 |

**The moat:** local-first privacy, no licence dependency, full Israeli life-stage coverage, household collaboration, evidence, and community. Not a marketplace.

---

## 5. New epics L1 to L14

Each epic has a **depth** label:
- **Track:** store the facts.
- **Understand:** explain what changed and why.
- **Decide:** run a calculator or scenario.
- **Act:** checklist, document, reminder or export.
- **Import:** the user supplies a file or manual data.
- **Local connector:** user-run automation on the user's machine, with no cloud credentials.
- **Checklist:** a guided action with no automated regulated act.

### L1 · Child and teen money hub
`P1` · `M` · `Fullstack/Product` · `#area:goals` `#israel` · **Depth: Track, Decide, Act**

**Outcome:** A parent can see the child's savings, allowance, education goal, childcare and school costs in one place, and a teen can learn with a safe, limited view.
**Why:** Israeli households start money decisions at birth, but most apps start at the first salary.
**Build:**
- [ ] Child profile with a savings plan, custodial account and education goal.
- [ ] Child allowance and birth grant tracker, with official source and year.
- [ ] Childcare and school cost budget, including annual and monthly view.
- [ ] Teen mode: allowance, first account, debit card and savings goal, with limited permissions.
- [ ] Scam and digital safety checklist for teens.
- [ ] Special needs child rights and support checklist.
**First slice:** Add a child savings goal that links to an existing account and shows monthly progress.
**Done when:** A parent can track one child end to end, and a teen can see only their own view.
**Depends on:** C4.3, C8.1, L12.
**Avoid:** investment advice for minors, product sales, complex tax planning.

### L2 · Service and first career transition
`P1` · `M` · `Fullstack/Product` · `#area:community` `#israel` · **Depth: Track, Decide, Act**

**Outcome:** A person leaving service or studies sees every right, grant, fund and first-job cost in one checklist, with the next action.
**Why:** The Israeli path from service to first job is full of time-limited rights and first-time products.
**Build:**
- [ ] Soldier pay, allowances and service rights checklist.
- [ ] Release grant, study fund and eligible uses.
- [ ] Student loan, tuition and rent plan.
- [ ] Pension and study fund data by file import or a local connector.
- [ ] First job checklist: payslip, tax coordination, pension, study fund, emergency fund.
- [ ] First car, license and travel goals.
**First slice:** Add a release grant and study fund checklist with official links.
**Done when:** A user can see the next 3 actions after release, with sources.
**Depends on:** L3, L9, L10.
**Avoid:** filing claims for the user, guaranteed grant amounts, product recommendations.

### L3 · Payslip and employee benefits decoder
`P1` · `M` · `Fullstack/Data` · `#area:tax` `#israel` · **Depth: Understand, Decide**

**Outcome:** A user can upload or enter a payslip and see gross, net, deductions, pension, study fund, overtime, bonus and benefits, with a "what changed" view.
**Why:** The payslip is the main source of truth for Israeli employees, and most apps ignore it.
**Build:**
- [ ] Payslip fields: gross, net, income tax, National Insurance, health, pension, study fund, other deductions.
- [ ] Explain every deduction, with a year and a source.
- [ ] Compare months and flag a change.
- [ ] Tax coordination checklist for two jobs.
- [ ] Annual refund checklist and Form 135 link.
**First slice:** Add a payslip decoder for one payslip with 5 fields.
**Done when:** A user can explain every line on a payslip without opening a spreadsheet.
**Depends on:** C6.1, C6.2.
**Avoid:** filing, final tax liability, payroll for a business.

### L4 · Self-employed and equity cockpit
`P1` · `L` · `Fullstack/Data` · `#area:tax` `#area:wealth` `#israel` · **Depth: Track, Understand, Decide**

**Outcome:** A freelancer or employee with equity sees business cash, tax reserve, pension, income stability and RSU or options in one place.
**Why:** Israeli income is increasingly mixed: salary, freelance, side income, equity and foreign accounts.
**Build:**
- [ ] Business and personal separation with a clear label.
- [ ] VAT and advance-tax reserve, with a year and a source.
- [ ] Pension and study fund for the self-employed.
- [ ] Income stability and concentration.
- [ ] RSU, option and ESPP tracking: vesting, cost, tax, concentration.
- [ ] Side income and foreign income categories.
- [ ] Aliyah, relocation and tax residency checklist.
- [ ] Business failure and debt restructuring checklist.
**First slice:** Add a tax reserve target for self-employed income.
**Done when:** A user can see how much of the business cash is already committed to tax.
**Depends on:** C6.1, L3, L8.
**Avoid:** bookkeeping, invoice issuing, VAT filing, payroll, legal advice.

### L5 · Couple and family formation
`P1` · `M` · `Fullstack/Product` · `#area:goals` `#israel` · **Depth: Track, Decide, Act**

**Outcome:** A couple can choose joint, separate or hybrid money, plan a wedding, birth, parental leave, childcare and school, and review family cover.
**Why:** Money is shared before it is merged. Most apps stop at a shared login.
**Build:**
- [ ] Joint, separate and hybrid money model with permissions.
- [ ] Shared goals and "who paid" fairness view.
- [ ] Wedding, birth, parental leave and child benefit planner.
- [ ] Childcare and school budget.
- [ ] Family insurance review and divorce or single-parent checklist.
**First slice:** Add a shared goal with a clear owner and contribution split.
**Done when:** Two people can see the same plan without seeing each other's private accounts.
**Depends on:** C4.3, L1, L9, L12.
**Avoid:** relationship advice, legal drafting, one-size-fits-all fairness.

### L6 · Home purchase and mortgage cockpit
`P1` · `L` · `Fullstack/Product` · `#area:housing` `#israel` · **Depth: Decide, Act**

**Outcome:** A buyer can see affordability, equity, purchase tax, closing costs, mortgage mix, LTV, stress test, prepay versus invest and ownership costs before signing.
**Why:** A home is the largest Israeli household decision, and the costs extend far beyond the mortgage payment.
**Build:**
- [ ] Full purchase journey: budget, equity, purchase tax, lawyer, broker, inspection, renovation.
- [ ] Mortgage mix: prime, fixed, variable, indexed, with a stress test.
- [ ] LTV, prepay versus invest, refinance and payment shock.
- [ ] Contractor guarantees and payment schedule.
- [ ] Arnona, vaad bayit, home insurance and mortgage-life insurance.
**First slice:** Add a closing-cost checklist with a total budget.
**Done when:** A buyer can see the full cash needed on day one and the monthly cost range.
**Depends on:** C7.3, L9.
**Avoid:** mortgage offers, bank contact, property valuation guarantees.

### L7 · Property investment, sale and renewal
`P2` · `L` · `Fullstack/Product` · `#area:housing` `#israel` · **Depth: Track, Decide, Act**

**Outcome:** A property owner can track rent, yield, expenses, vacancy, sale proceeds, capital gains and renewal rights in one place.
**Why:** Israeli households often hold one or more properties, and the tax and rights are scattered.
**Build:**
- [ ] Rental income, expenses, vacancy and yield.
- [ ] Tenant and landlord rights checklist.
- [ ] Sale proceeds, capital gains, betterment levy and timing.
- [ ] Purchase groups, urban renewal and protected tenancy checklist.
- [ ] Property document vault and renewal dates.
**First slice:** Add a rental yield card for one property.
**Done when:** An owner can see net yield and the tax questions before a sale.
**Depends on:** C7.3, L6, L12.
**Avoid:** property management, legal advice, guaranteed valuations.

### L8 · Full wealth and alternatives
`P1` · `L` · `Fullstack/Data` · `#area:wealth` `#israel` · **Depth: Track, Understand**

**Outcome:** Every asset and liability is in one net-worth view: cash, deposits, funds, stocks, bonds, pension, study fund, property, crypto, P2P, private equity, RSUs, commodities and foreign accounts.
**Why:** A 360 platform cannot stop at bank accounts and a single portfolio.
**Build:**
- [ ] Full asset taxonomy with liquidity and tax treatment.
- [ ] Brokerage, fund and pension data by file import or a local connector; no universal connection.
- [ ] Crypto, P2P, private equity, collectibles and foreign accounts.
- [ ] RSU, options and concentrated employer stock.
- [ ] Portfolio analytics: allocation, currency, sector, concentration, gainers and losers.
- [ ] Dividends, splits and tax lots.
- [ ] Windfall and inheritance allocation checklist.
**First slice:** Add one alternative asset with value, cost, currency and source.
**Done when:** Net worth covers every asset class the user owns, with evidence.
**Depends on:** C5.1, C5.2, C5.3, C5.4, L4.
**Avoid:** trading, custody, price predictions, product recommendations.

### L9 · Protection, debt and resilience
`P1` · `L` · `Fullstack/Product` · `#area:insurance` `#area:trust` · **Depth: Track, Understand, Act**

**Outcome:** A household can see cover, gaps, duplicates, renewals, claims, debt cost, credit score, emergency fund and income shock in one place.
**Why:** Protection and debt are the two largest sources of financial fragility in Israeli households.
**Build:**
- [ ] Insurance coverage map: life, health, disability, LTC, home, car, mortgage life, business.
- [ ] Policies by import or manual entry; no insurance hub dependency.
- [ ] Gaps, duplicates, renewals and claims checklist.
- [ ] Debt cockpit: overdraft, cards, installments, loans and mortgage.
- [ ] Merchant intelligence and top payees, with anomaly evidence.
- [ ] Emergency fund and liquidity ladder.
- [ ] Fraud, phishing, unauthorized charge and recovery checklist.
- [ ] Market crash and income shock playbook.
**First slice:** Add a coverage-gap card for one family profile.
**Done when:** A household can see the top 3 protection or debt risks with a next action.
**Depends on:** C6.3, L12.
**Avoid:** selling insurance, recommending a policy, credit offers, debt settlement.

### L10 · Tax lifecycle and rights engine
`P1` · `L` · `Fullstack/Data` · `#area:tax` `#area:rights` `#israel` · **Depth: Understand, Decide, Act**

**Outcome:** A user sees the tax and rights checklist for their stage: refund, losses, donations, rental, foreign income, reserves, arnona, work grant, child savings, disability, unemployment.
**Why:** Israeli tax and rights are year-specific, status-specific and easy to miss.
**Build:**
- [ ] Annual tax checklist with a year and an official source.
- [ ] Refund, loss carryforward, donations and credit points.
- [ ] Rental, foreign, crypto and self-employed income.
- [ ] Rights wizard: reserves, arnona, work grant, child savings, disability, unemployment.
- [ ] Unemployment rights and retraining checklist.
- [ ] "What if I sell" and "what if I earn more" estimates.
**First slice:** Add one rights wizard for reserve duty.
**Done when:** A user can see what applies, what is missing and where to act.
**Depends on:** C6.1, C6.2, C6.3, L4.
**Avoid:** filing, final entitlement, legal or tax representation.

### L11 · Estate, late life and long-term care
`P1` · `M` · `Product/Docs` · `#area:planning` `#israel` · **Depth: Decide, Act**

**Outcome:** A household can prepare a will, beneficiaries, power of attorney, guardianship, digital legacy, funeral and care funding checklist, and see the cost range.
**Why:** The last life stage is the least covered and the most expensive to improvise.
**Build:**
- [ ] Will and probate checklist, with official links.
- [ ] Beneficiary review across pension, insurance and accounts.
- [ ] Power of attorney, guardianship and digital legacy checklist.
- [ ] Long-term care and health cost planner.
- [ ] Aging parents, care coordination and widowhood checklist.
- [ ] Windfall and sudden wealth checklist.
- [ ] Estate inventory, funeral and family transfer checklist.
**First slice:** Add a beneficiary review checklist across 3 product types.
**Done when:** A user can see the documents and people that need attention, with a next action.
**Depends on:** L9, L12, C7.1.
**Avoid:** legal drafting, probate representation, product sales, guaranteed care costs.

### L12 · Family document vault
`P1` · `M` · `Fullstack/Security` · `#area:trust` · **Depth: Track, Act**

**Outcome:** Every important document has a home, an owner, an expiry and an emergency access path: IDs, policies, pension reports, wills, contracts, property and tax.
**Why:** A family document is a start, but a 360 platform needs a searchable, encrypted, exportable vault.
**Build:**
- [ ] Encrypted local vault with categories, tags and expiry reminders.
- [ ] Emergency access and "who can find this" view.
- [ ] Link a document to an account, policy, property or person.
- [ ] Export, wipe and restore coverage.
- [ ] No cloud sync by default.
**First slice:** Add an expiry reminder for one insurance policy.
**Done when:** A household member can find a document in under 30 seconds.
**Depends on:** C8.3, C8.5.
**Avoid:** cloud custody, OCR for every format, legal interpretation.

### L13 · Life-stage coaching and scenarios
`P1` · `M` · `Fullstack/Product` · `#area:planning` · **Depth: Understand, Decide**

**Outcome:** A user at any stage gets a short "what matters now" checklist, a what-if scenario and a guide, without generic content or advice.
**Why:** The platform is only 360 if it knows what to show a 22-year-old, a parent and a retiree.
**Build:**
- [ ] Life-stage mode with 3 checks per stage.
- [ ] "What if" scenarios: buy, retire, change job, child, divorce, inheritance.
- [ ] Life-event timeline and impact on cash flow, net worth and FI.
- [ ] Short guides with a source and a review date.
- [ ] A weekly "next 3 actions" card.
**First slice:** Add the 3 checks for the student stage.
**Done when:** A new user sees a stage-specific first screen, not a generic dashboard.
**Depends on:** C7.2, L1-L12.
**Avoid:** advice, engagement loops, generic blog dumps.

### L14 · Cash, FX and wallet 360
`P2` · `M` · `Fullstack/Product` · `#area:cashflow` · **Depth: Track**

**Outcome:** Cash, foreign currency, prepaid cards, wallets and travel money are part of the same picture, with exchange-rate evidence.
**Why:** Israeli households hold shekels, dollars, euros and cash, and most apps lose that money.
**Build:**
- [ ] Cash accounts per currency, with manual entry.
- [ ] FX rates with an as-of date and source.
- [ ] Prepaid and wallet balances.
- [ ] Travel budget and multi-currency view.
- [ ] Transfer and conversion tracking without double counting.
**First slice:** Add a USD cash account to net worth.
**Done when:** Cash and FX are included in net worth and spending without double counting.
**Depends on:** C3.1, L8.
**Avoid:** currency trading, remittance, custody.

---

## 6. What we will not build

- Custody, money movement, trading, bill payment or credit applications.
- Tax filing, legal drafting, probate representation or insurance sales.
- Investment advice, robo-advisory, product ranking or paid placement.
- Full bookkeeping, invoicing, VAT filing or payroll.
- A social feed, public comparison, gamification or shaming.
- A hosted database of household data.
- A promise of universal bank or product coverage.
- Reverse mortgage, annuity or any regulated product we do not own.
- A licensed aggregator, an open banking API dependency, or a direct connection to every bank, pension provider, insurer or investment house.
- A feature that needs a financial licence. Replace it with an import, a local connector, manual entry or a checklist.

**Why:** These are either regulated, a conflict of interest, or a permanent surface area that does not improve a household decision.

---

## 7. 10/10 without over-engineering

A 10/10 Penny is not the app with the most buttons. It is the app that answers the next decision at every stage, with proof.

- **12 stages, 10 domains, 1 workspace.** Every stage has a start screen and a checklist.
- **Four depth levels.** Track, understand, decide, act. Rare events stop at act.
- **One asset taxonomy.** Every asset and liability has a type, liquidity, currency, source and as-of.
- **One evidence rule.** Every number has a formula, a source or an as-of date.
- **One document rule.** Every important document has a home and an owner.
- **One household rule.** Roles and permissions, with separate and shared money.
- **One exit rule.** Export, wipe and restore for every new table.
- **One build rule.** No licence assumption. If it needs a financial licence, use an import, a local connector, manual entry or a checklist.
- **One community rule.** Each epic has a first slice that a new contributor can ship.

---

## 8. Release lanes

| Release | Theme | Epics |
|---|---|---|
| v1.2 | Trust and contributors | C1.1-C1.4, C8.1, C8.3, C6.1 foundation |
| v1.3 | Israeli depth | C2.2, C5.1-C5.3, C6.1 full, C6.2, C7.1 |
| v1.4 | Daily habit | C3.1, C3.3, C4.1, C4.2, C2.1, C2.3 |
| v1.5 | Life stages, part 1 | L1, L2, L3, L5, L6, L9, L12 |
| v1.6 | Life stages, part 2 | L4, L7, L8, L10, L11, L13, L14 |
| v2.0 | One-stop shop | C2.4, C3.2, C5.4, C7.2, C7.3, C8.2, C8.4, C8.5 |

**Timing rule:** a release closes when "done" is true, not when the date arrives.

---

## 9. How to contribute to a life-stage epic

1. Pick an L epic and read its card above.
2. Open or claim the parent Issue. Split it into 2-4 child issues.
3. Start with the "First slice", not the whole epic.
4. For tax, pension, rights or legal content, add an official source and a year.
5. Add a fixture or a synthetic example. Never use real household data.
6. Add a test, a doc and a screenshot in Hebrew and English if there is UI.
7. Link the PR with `Closes #<task>`.

**Best non-code contribution:** research one official source, write a 5-line checklist, and add a test fixture. That is how the 360 map gets deeper without over-engineering.

---

## 10. Definition of done for the 360 map

- [ ] Every life stage has at least one start screen and one checklist.
- [ ] Every asset and liability type is covered by a taxonomy.
- [ ] Every regulated area has a source, a year and a disclaimer.
- [ ] Every document has a home, an owner and an expiry.
- [ ] Every household member has a role and a private view where needed.
- [ ] Every new table has export, wipe and restore coverage.
- [ ] Every epic has a first slice and a test path.
- [ ] No feature promises advice, filing, legal service or a product sale.

