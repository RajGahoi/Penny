# Epic specification template

Copy this file for a large epic. Fill every section. If a section is not relevant, write "Not applicable" and why. A child issue should not need to re-read the whole roadmap.

---

## 1. Identity

- **Epic ID:**
- **Title (Hebrew):**
- **Title (English):**
- **Parent issue:**
- **Milestone:**
- **Priority:**
- **Size:**
- **Main skill:**
- **Sensitivity:** none / financial / credentials / identity

## 2. Problem

What can a household not do today? One paragraph. No solution.

## 3. User job

One sentence in the form: "When I ..., I want to ..., so I can ...".

## 4. Israeli context

What is specific to Israel? A bank, a tax rule, a pension product, a benefit, a form, a billing cycle. Include:

- Official source URL:
- Year:
- Date checked:
- What changes if the rule changes:

## 5. Evidence

What must be true for the user to trust the result?

- Source row or table:
- Formula:
- As-of date:
- What is missing and how it is shown:

## 6. Scope

In scope:
- ...
- ...

Out of scope:
- ...
- ...

## 7. Experience

- Entry point:
- Main screen:
- Empty state:
- Error state:
- Stale data state:
- Keyboard path:
- RTL and English:
- Privacy mode:
- Mobile:

## 8. Data model

- New tables:
- New columns:
- Indexes:
- Migration number:
- Backfill:
- Export and wipe coverage:
- Foreign keys and cascades:

## 9. API

- Routes:
- Methods:
- Roles:
- Workspace scoping:
- Body limit:
- Rate limit:
- Error shape:
- Route policy entry:
- OpenAPI update:

## 10. Logic

- Pure functions:
- Inputs and outputs:
- Rounding and money rules:
- Date and timezone rules:
- Edge cases:
- Failure modes:

## 11. Tests

| Layer | File | What it proves |
|---|---|---|
| Unit | | |
| Component | | |
| Contract | | |
| E2E | | |
| A11y | | |
| Security | | |
| Migration | | |

## 12. Rollout

- Feature flag:
- Default state:
- Backward compatibility:
- Rollback:
- Docs:
- CHANGELOG:
- Release note:

## 13. Risks

- Money:
- Privacy:
- Security:
- Data loss:
- Accessibility:
- Performance:
- Legal or advice boundary:

## 14. Child issues

- [ ] Task 1:
- [ ] Task 2:
- [ ] Task 3:

## 15. Open questions

- ...
- ...

## 16. Definition of Done

- [ ] The user can complete the job from the main screen.
- [ ] Every number has evidence.
- [ ] Every text is in Hebrew and English.
- [ ] Unit, component and contract tests pass.
- [ ] P0 E2E passes if the epic touches money, data or access.
- [ ] Migration and restore drill pass if the schema changed.
- [ ] Docs and CHANGELOG are updated.
- [ ] No real data or secrets.
