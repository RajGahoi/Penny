# 24 good first issues

**בעברית:** 24 משימות פתיחה. לכל אחת קובץ, פקודת בדיקה ו-3 תנאי "גמור". בחר אחת, כתוב "אני לוקח את זה", ופתח PR קטן.

These are real, small tasks. Each one is 30-120 minutes, touches one file or two, and has a clear test. They are designed for a first contribution.

**Before you start:**
- Read [CONTRIBUTOR-PLAYBOOK](CONTRIBUTOR-PLAYBOOK.md).
- Run `npm install` and `npm run demo` once.
- Claim the issue with a 3-line plan.
- Do not use real bank data, account numbers or screenshots.

**Definition of done for every task:**
- [ ] The test fails before the change and passes after, or the new test is meaningful.
- [ ] `npm run test:changed` passes.
- [ ] `npm run lint` and `npm run format:check` pass.
- [ ] The PR explains what and why in 1-2 sentences.
- [ ] No `.only`, no unexplained `.skip`, no snapshot without an assertion.

---

## GF-01 · i18n placeholder and empty-string test

**Time:** 45 minutes · **Difficulty:** Good first · **Area:** i18n
**File:** `tests/i18n.test.ts`
**Why:** A missing placeholder breaks a sentence in one language. An empty string is worse than a missing key.

**Task:**
- Add a test that collects every `{placeholder}` in each leaf of `he.json` and `en.json` and asserts the sets are equal per key.
- Add a test that no leaf value is an empty string or only whitespace.
- Keep the existing key-set test.

**Test:**
```bash
npm test -- tests/i18n.test.ts
```

**Done when:**
- [ ] The placeholder test fails if `{count}` exists in one language only.
- [ ] The empty-string test fails on a whitespace-only value.
- [ ] The test names say what broke.

---

## GF-02 · Goal focus empty state component test

**Time:** 60 minutes · **Difficulty:** Good first · **Area:** Home
**Files:** `tests/components/goal-focus.test.tsx`, `src/components/home/goal-focus.tsx`
**Why:** The empty state is the first thing a new household sees. It should not crash or show a zero as a goal.

**Task:**
- Render `GoalFocus` with no goal.
- Assert the empty copy by namespace key, not by Hebrew or English prose.
- Assert there is no progress bar and no amount.
- Run `expectNoSeriousA11yViolations`.

**Test:**
```bash
npm run test:components -- tests/components/goal-focus.test.tsx
```

**Done when:**
- [ ] Empty state renders.
- [ ] No `NaN`, `Infinity` or `0%` in the empty state.
- [ ] Axe has no serious or critical finding.

---

## GF-03 · Goal feasibility edge cases

**Time:** 45 minutes · **Difficulty:** Good first · **Area:** Goals
**File:** `tests/goal-feasibility.test.ts`
**Why:** A zero monthly saving or a target below the current amount should return a clear result, not `NaN`.

**Task:**
- Add cases for `monthlySaving = 0`, `target <= current`, and a negative monthly amount.
- Assert the result is finite or an explicit `null`, never `NaN` or `Infinity`.
- Assert the function does not throw.

**Test:**
```bash
npm test -- tests/goal-feasibility.test.ts
```

**Done when:**
- [ ] Three edge cases are covered.
- [ ] The assertions explain the expected behavior.
- [ ] No implementation change unless a real bug is found.

---

## GF-04 · Calendar DST and month boundary

**Time:** 60 minutes · **Difficulty:** Good first · **Area:** Cash flow
**File:** `tests/calendar.test.ts`
**Why:** Israel changes clocks, and a day can be 23 or 25 hours. A month boundary can duplicate or drop a day.

**Task:**
- Use `vi.setSystemTime` in `Asia/Jerusalem`.
- Add a case around the DST change and a case around the last day of a month.
- Assert the number of days and the first and last date are correct.

**Test:**
```bash
npm test -- tests/calendar.test.ts
```

**Done when:**
- [ ] DST is covered.
- [ ] Month boundary is covered.
- [ ] The test does not use `new Date()` in an assertion.

---

## GF-05 · Mortgage prime-track edge

**Time:** 60 minutes · **Difficulty:** Good first · **Area:** Housing
**File:** `tests/mortgage.test.ts`
**Why:** A prime track can reset. A zero or negative rate should not produce a negative payment.

**Task:**
- Add a case with a prime-linked track and a rate change.
- Add a case where the rate is 0.
- Assert the payment is finite and the schedule sums to the principal within a small tolerance.

**Test:**
```bash
npm test -- tests/mortgage.test.ts
```

**Done when:**
- [ ] The schedule is finite.
- [ ] The principal is fully repaid.
- [ ] The test names the track type.

---

## GF-06 · Payees route boundary and workspace test

**Time:** 60 minutes · **Difficulty:** Good first · **Area:** Connections
**Files:** `tests/api-boundaries.test.ts`, `src/app/api/payees/route.ts`
**Why:** A malformed body must be 4xx, not 5xx. A foreign workspace must be 403.

**Task:**
- Add a malformed JSON body case to the payees route.
- Add an invalid id case.
- Add a request with a foreign `x-workspace-id` and assert 403.

**Test:**
```bash
npm test -- tests/api-boundaries.test.ts
```

**Done when:**
- [ ] No case returns 5xx.
- [ ] The foreign workspace case returns 403.
- [ ] The route policy is unchanged unless a new method is needed.

---

## GF-07 · Keyboard path for the goals page

**Time:** 90 minutes · **Difficulty:** Good first · **Area:** Accessibility
**File:** `e2e/a11y.spec.ts`
**Why:** Keyboard users must be able to open a goal, edit it and close it.

**Task:**
- Open `/budget/goals`.
- Tab to the first goal control.
- Press Enter or Space, then Escape.
- Assert focus returns to the trigger and the page has no overflow.

**Test:**
```bash
npm run test:a11y
```

**Done when:**
- [ ] The path works with keyboard only.
- [ ] Focus is visible.
- [ ] The test fails if Escape does not return focus.

---

## GF-08 · Synthetic Israeli bank CSV fixture

**Time:** 90 minutes · **Difficulty:** Good first · **Area:** Import
**Files:** `tests/fixtures/`, `tests/import-parse-file.test.ts`
**Why:** A real format is the best way to catch a parser regression. It must be synthetic.

**Task:**
- Add a small CSV with Hebrew headers, 3 rows and 1 refund.
- Assert the parsed dates, amounts and kind.
- Assert a duplicate row is detected.
- Add a comment that the data is synthetic.

**Test:**
```bash
npm run test:import
```

**Done when:**
- [ ] The fixture has no real names, accounts or amounts from a real statement.
- [ ] The parse test covers expense, income or refund, and duplicate.

---

## GF-09 · Calendar view empty state

**Time:** 75 minutes · **Difficulty:** Good first · **Area:** Cash flow
**Files:** `tests/components/calendar-view.test.tsx`, `src/components/calendar/calendar-view.tsx`
**Why:** A month with no transactions should say so, not show an empty grid with no explanation.

**Task:**
- Render the calendar with no events.
- Assert the empty copy by namespace key.
- Assert the filter still works and the grid does not overflow.
- Run axe.

**Test:**
```bash
npm run test:components -- tests/components/calendar-view.test.tsx
```

**Done when:**
- [ ] Empty state is explicit.
- [ ] The filter is still usable.
- [ ] No serious or critical axe finding.

---

## GF-10 · Milestones ordering test

**Time:** 60 minutes · **Difficulty:** Good first · **Area:** Life planning
**File:** `tests/milestones.test.ts`
**Why:** Two events in the same year, a negative amount and a past event should not reorder the timeline.

**Task:**
- Add a test file for the milestones logic.
- Cover same-year ordering, a negative amount and a past date.
- Assert deterministic order and no mutation of the input.

**Test:**
```bash
npm test -- tests/milestones.test.ts
```

**Done when:**
- [ ] Order is deterministic.
- [ ] The input is not mutated.
- [ ] The test uses fixed dates.

---

## GF-11 · Tag rename and merge test

**Time:** 45 minutes · **Difficulty:** Good first · **Area:** Budget
**File:** `tests/tags.test.ts`
**Why:** A rename must keep every transaction link. A merge must not orphan a tag.

**Task:**
- Add a test that renames a tag and asserts the transactions still point to it.
- Add a test that merges two tags and asserts the count is the sum and no orphan remains.
- Assert no duplicate tag name survives.

**Test:**
```bash
npm test -- tests/tags.test.ts
```

**Done when:**
- [ ] Rename preserves links.
- [ ] Merge sums counts.
- [ ] No orphan row.

---

## GF-12 · Pension label mapping edge cases

**Time:** 45 minutes · **Difficulty:** Good first · **Area:** Pension
**File:** `tests/pension.test.ts`
**Why:** Provider labels mix Hebrew and English. A wrong mapping puts a study fund in the pension bucket.

**Task:**
- Add cases for a Hebrew label, an English label and a mixed label.
- Add an unknown label and assert the explicit fallback.
- Add an empty string and assert it does not throw.

**Test:**
```bash
npm test -- tests/pension.test.ts
```

**Done when:**
- [ ] Hebrew, English and mixed labels are covered.
- [ ] The unknown fallback is explicit.
- [ ] An empty label does not throw.

---

## GF-13 · Child savings and birth grant source brief

**Time:** 90 minutes · **Difficulty:** Good first · **Area:** Life stages
**File:** `docs/roadmap/research/child-savings.md`
**Why:** The child stage needs a source, not a guess.

**Task:**
- Find the official source for the national child savings plan and the birth grant.
- Write eligibility, amount, tax, withdrawal rules and a 5-line parent checklist.
- Add the source URL, the year and the date checked.

**Done when:**
- [ ] Every claim has an official link and a year.
- [ ] The checklist is 5 lines, not an article.
- [ ] There is no advice and no real personal data.

---

## GF-14 · Release grant and service rights brief

**Time:** 90 minutes · **Difficulty:** Good first · **Area:** Life stages
**File:** `docs/roadmap/research/release-grant.md`
**Why:** Service leavers face time-limited rights and grants.

**Task:**
- Find the official sources for the release grant, study fund and service rights.
- Write eligibility, timing, documents and a 5-line checklist.
- Add the source URL, the year and the date checked.

**Done when:**
- [ ] Every claim has an official link and a year.
- [ ] The checklist names the next action.
- [ ] There is no advice and no real personal data.

---

## GF-15 · Home purchase costs brief

**Time:** 90 minutes · **Difficulty:** Good first · **Area:** Life stages
**File:** `docs/roadmap/research/home-purchase-costs.md`
**Why:** Buyers underestimate purchase tax, closing costs and first-year ownership costs.

**Task:**
- Find the official sources for purchase tax, betterment levy and closing costs.
- Write a cost checklist: tax, lawyer, broker, inspection, renovation, arnona, vaad bayit, insurance.
- Add the source URL, the year and the date checked.

**Done when:**
- [ ] Every cost has a source or a labelled estimate.
- [ ] The checklist fits on one screen.
- [ ] There is no advice and no real personal data.

---

## GF-16 · Estate and probate checklist brief

**Time:** 90 minutes · **Difficulty:** Good first · **Area:** Life stages
**File:** `docs/roadmap/research/estate-checklist.md`
**Why:** The last life stage is the least documented and the most expensive to improvise.

**Task:**
- Find the official sources for a will, probate, beneficiaries and power of attorney.
- Write a 7-line checklist and a document list.
- Add the source URL, the year and the date checked.

**Done when:**
- [ ] The checklist says what to prepare, not how to draft a will.
- [ ] Every claim has an official link and a year.
- [ ] There is no legal advice and no real personal data.

---

## GF-17 · Long-term care and disability rights brief

**Time:** 90 minutes · **Difficulty:** Good first · **Area:** Life stages
**File:** `docs/roadmap/research/ltc-rights.md`
**Why:** Families discover care rights only after a crisis.

**Task:**
- Find the official sources for long-term care insurance, disability rights and support.
- Write a 5-line checklist and a list of documents.
- Add the source URL, the year and the date checked.

**Done when:**
- [ ] The checklist distinguishes insurance, National Insurance and private cover.
- [ ] Every claim has an official link and a year.
- [ ] There is no advice and no real personal data.

---

## GF-18 · Self-employed tax reserve brief

**Time:** 90 minutes · **Difficulty:** Good first · **Area:** Life stages
**File:** `docs/roadmap/research/self-employed-tax.md`
**Why:** Freelancers often spend money that is already committed to tax.

**Task:**
- Find the official sources for VAT, advance tax and the tax reserve.
- Write a simple reserve formula and a 5-line checklist.
- Add the source URL, the year and the date checked.

**Done when:**
- [ ] The formula has inputs, assumptions and a source.
- [ ] The checklist names the next action.
- [ ] There is no tax advice and no real personal data.

---

## GF-19 · Contract test for one route

**Time:** 90 minutes · **Difficulty:** Good first · **Area:** Backend
**File:** `tests/api-contract.test.ts`
**Why:** A route without a contract is a route that breaks a client silently.

**Task:**
- Pick one route and add a success and an error case.
- Assert the response envelope and the required fields.
- Keep the OpenAPI document in sync.

**Done when:**
- [ ] The test fails when a required field is removed.
- [ ] The error case is 4xx, not 5xx.
- [ ] `npm run check:openapi` passes.

---

## GF-20 · Migration test for one index or constraint

**Time:** 90 minutes · **Difficulty:** Good first · **Area:** Data
**File:** `tests/migrations/`
**Why:** A schema change without a test is a restore drill waiting to fail.

**Task:**
- Add a test for one index or constraint.
- Use a synthetic database, never a real one.
- Assert the query plan or the constraint behavior.

**Done when:**
- [ ] The test fails if the index or constraint is missing.
- [ ] The test is deterministic.
- [ ] `npm run test:ops` passes.

---

## GF-21 · Empty-state component test

**Time:** 60 minutes · **Difficulty:** Good first · **Area:** Frontend
**File:** `tests/components/`
**Why:** Empty states are the first screen a new household sees.

**Task:**
- Render one component with empty data.
- Assert the copy by namespace key, not prose.
- Run axe.

**Done when:**
- [ ] The empty state renders.
- [ ] No `NaN` or `0%`.
- [ ] No serious or critical axe finding.

---

## GF-22 · Keyboard path for one page

**Time:** 90 minutes · **Difficulty:** Good first · **Area:** Accessibility
**File:** `e2e/a11y.spec.ts`
**Why:** A keyboard user must complete one full task without a mouse.

**Task:**
- Pick one P0 page.
- Tab to the first control, activate it and close it.
- Assert focus returns and remains visible.

**Done when:**
- [ ] The path works with keyboard only.
- [ ] Focus returns to the trigger.
- [ ] `npm run test:a11y` passes.

---

## GF-23 · Synthetic parser fixture

**Time:** 90 minutes · **Difficulty:** Good first · **Area:** Import
**File:** `tests/fixtures/`, `tests/import-parse-file.test.ts`
**Why:** A parser without a fixture breaks on the next format change.

**Task:**
- Add a small synthetic CSV or OFX fixture.
- Assert parse, amount, date and one duplicate.
- Mark the fixture as synthetic.

**Done when:**
- [ ] No real names, accounts or amounts.
- [ ] The parse test covers one failure mode.
- [ ] `npm run test:import` passes.

---

## GF-24 · Profile one slow endpoint

**Time:** 90 minutes · **Difficulty:** Good first · **Area:** Performance
**File:** `qa/perf-baseline.json`
**Why:** A performance number without rows, connections and seed is not a measurement.

**Task:**
- Profile one endpoint with a fixed seed.
- Record rows, connections, duration and p95.
- Add or update one budget.

**Done when:**
- [ ] The number is reproducible.
- [ ] The configuration is recorded.
- [ ] `npm run check:perf` passes.

---

## How to claim

```md
### I want GF-0X

- GitHub handle:
- Experience:
- Plan (3 lines):
- ETA:
- Need help with:
```

A maintainer assigns within 3 business days. If you get stuck for 20 minutes, comment in the issue with the error and what you tried. That is normal, not a failure.

---

## After your first PR

Pick a `P1` task. Read the epic card in [FEATURES.he.md](FEATURES.he.md) or [FEATURES.en.md](FEATURES.en.md). Take one "first slice". Do not take a whole epic on your first feature.
