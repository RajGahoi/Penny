# Issues and Projects: the operating system

**In one line:** `roadmap.json` is the local source of truth. `board.html` is the local view. GitHub Issues and Projects are the public mirror. `ROADMAP.md` is the story. Status lives in one place only.

**בעברית:** `roadmap.json` הוא מקור האמת המקומי. `board.html` הוא הלוח המקומי. GitHub Issues ו-Projects הם המראה הציבורית. `ROADMAP.md` הוא הסיפור. סטטוס חי רק במקום אחד.

---

## 1. Decision

Use **local first**, with GitHub as a mirror.

| Layer | Owns | Does not own |
|---|---|---|
| `roadmap.json` | Local status, priority, size, category, life stage, release, GitHub link | Discussion, PR history |
| `board.html` and `BOARD.md` | Local board, generated from the JSON | Source data, public discussion |
| Issues | The public task, discussion, owner, PR link, history, sub-issues | Local status |
| Projects | The public view when the API is available | The local source of truth |
| ROADMAP.md | Narrative, order, instructions, links | Daily status |
| CHANGELOG.md | What shipped | Plans |
| Milestones | Public release grouping (v1.2, v1.3, v1.4, v1.5, v1.6, v2.0) | A second status field |

**Why local first:** an open source, local-first product should not depend on a financial licence, an open banking API or a GitHub rate limit to plan its work.
**Why not Issues only:** no offline board, no local source, weak grouping, API dependency.
**Why not Projects only:** drafts have no good discussion, no PR link, no sub-issues, no search.
**Why not status in both:** two sources of truth become two different truths. The local JSON wins for status; GitHub is a mirror.

---

## 2. The shape of work

```
Epic Issue (parent)
├── Task Issue (child) -> one PR
├── Task Issue (child) -> one PR
└── Task Issue (child) -> one PR
```

Rules:
- One epic fits 2 weeks of one person.
- One task fits 2 days and one PR.
- A PR changes one concern and stays under about 400 changed lines.
- If a task touches more than 3 areas or needs 2 unrelated decisions, split it.
- An epic without at least 2 child issues is not ready. Split it first.

---

## 3. One-time setup, about 30 minutes

### 3.1 Labels

Create the labels in the table below. Use GitHub UI or `gh label create`.

Examples:

```bash
gh label create "roadmap" --color "5319E7" --description "Tracked on the Penny roadmap"
gh label create "type:epic" --color "6F42C1" --description "Parent issue for a roadmap epic"
gh label create "area:tax" --color "1D76DB" --description "Israeli tax center and tax tools"
gh label create "priority:P0" --color "B60205" --description "Now, blocks contributors or trust"
gh label create "difficulty:good-first" --color "7057FF" --description "Good for a first contribution"
```

**Labels are attributes, not workflow.** Do not create `status:*` labels. Status is a Project field.

### 3.2 Project

1. Create a Project named `Penny Roadmap`.
2. Add the fields in section 4.
3. Add the views in section 5.
4. Enable the built-in workflows in section 6.
5. Add the repository so items can be added from Issues.

### 3.3 Milestones

Create:
- `v1.2` - Trust and contributors
- `v1.3` - Israeli depth
- `v1.4` - Daily habit
- `v2.0` - One-stop shop

Use the milestone as the release field. Do not add a duplicate `Release` custom field.

### 3.4 Seed the board

1. Create one parent Issue per epic with `roadmap_epic.yml`.
2. Create 2-4 child Issues with `roadmap_task.yml`.
3. Link each child with "Add sub-issue".
4. Add each parent to the Project.
5. Set Category, Priority, Size, Difficulty, Skill and Milestone.
6. Create a pinned Issue called `Roadmap index` with links to all 59 epics: the 29 foundational, 14 life-stage and 16 engineering epics.
7. Add `roadmap` to every issue so the auto-add workflow picks it up.

---

## 4. Project fields

| Field | Type | Options | Required |
|---|---|---|---|
| Status | Single select | Backlog, Ready, In progress, In review, Blocked, Done | Yes |
| Category | Single select | Community, Connections, Daily cash flow, Budget and goals, Wealth and pension, Tax and rights, Life planning, Trust and platforms | Yes |
| Life stage | Single select | Childhood, Teens, Service, Studies, Couple and family, Home, Peak career, Pre-retirement, Retirement, Late life, Estate, Cross-life, Business | For L epics |
| Priority | Single select | P0, P1, P2, P3 | Yes |
| Size | Single select | XS, S, M, L, XL | Yes |
| Difficulty | Single select | Good first, Intermediate, Advanced | Yes |
| Skill | Single select | Frontend, Backend, Data and SQL, Design, QA, Docs, Translation, Security, Product | Yes |
| Sensitivity | Single select | None, Financial, Credentials, Identity | No |
| Official source | Text | URL and year for tax, pension, rights | Tax, pension, rights |
| Target date | Date | Used by the Roadmap view | For P0 and P1 |
| Assignee | Built-in | One person | When In progress |
| Milestone | Built-in | v1.2, v1.3, v1.4, v2.0 | Yes |

**Owner:** use the built-in assignee. Do not add a separate owner field.

**Sensitivity:** `Credentials` and `Identity` need an extra review. `Financial` needs a test on money paths.

---

## 5. Views

| View | Layout | Group by | Filter | Sort |
|---|---|---|---|---|
| Roadmap | Roadmap | Milestone | Status not Done | Target date |
| Board | Board | Status | None | Priority |
| Good First | Table | Difficulty | Difficulty = Good first, Status = Ready or Backlog | Priority |
| Help Wanted | Table | Category | Label = help wanted, Assignee empty | Priority |
| By Category | Table | Category | Status not Done | Priority |
| My Work | Board | Status | Assignee = @me | Priority |
| Blocked | Table | Category | Status = Blocked or label = blocked | Priority |
| Recently Done | Table | Milestone | Status = Done, closed in last 30 days | Closed date |

**Roadmap view:** set the date field to `Target date`. If a P1 has no date, it does not appear. Put a date on every P0 and P1.

**Board view:** columns are Status. Do not add a second status field.

---

## 6. Built-in workflows

| Workflow | Action | Why |
|---|---|---|
| Auto-add to project | Add an item when it has the `roadmap` label | No manual copy |
| Item closed | Set Status to Done | One close action |
| Pull request linked | Set Status to In review | Review is visible |
| Auto-archive items | Archive 30 days after Done | Keep the board small |

**Phase 1:** built-in workflows only. No custom GitHub Actions. Add custom automation only when a real pain repeats three times.

---

## 7. Issue lifecycle

| Status | Meaning | Exit rule |
|---|---|---|
| Backlog | Captured, not ready | DoR met -> Ready |
| Ready | Can be claimed | Assigned and branch opened -> In progress |
| In progress | Someone is working | PR opened -> In review |
| In review | PR open, CI or review | Merged -> Done; changes requested -> In progress |
| Blocked | A dependency or a decision | Blocker named and owner set -> Ready |
| Done | Merged, tested, documented | Auto after close |

**A task is not In progress until a branch exists.** A claim comment alone is not progress.

**A task is not Done because the code merged.** It is Done when the test and doc exist, or the PR says why no doc was needed.

### Definition of Ready
- [ ] One sentence outcome.
- [ ] Exact starting file.
- [ ] One test path.
- [ ] 2-3 done conditions.
- [ ] Size and skill.
- [ ] No hidden dependency.
- [ ] No financial licence, open banking API or universal provider connection is required. If it is, rewrite it as an import, a local connector, manual entry or a checklist.
- [ ] Official source for tax, pension or rights.

### Definition of Done
- [ ] PR merged.
- [ ] Test added and green.
- [ ] Copy in `he.json` and `en.json`.
- [ ] Route, component or migration checklist passed.
- [ ] Docs updated if behavior changed.
- [ ] No real data or secrets.
- [ ] CHANGELOG entry for a user-visible change.

---

## 8. Claim policy

### The claim comment

```md
### I want this

- GitHub handle:
- Experience:
- Plan (3 lines):
- ETA:
- Need help with:
```

### Rules
- One active task per person. Up to 3 assigned in total.
- A maintainer assigns within 3 business days.
- If there is no branch or comment for 14 days, the task returns to Ready and is unassigned. A polite comment is required, no shame.
- If you need to drop it, comment. That is a good contribution, not a failure.
- An issue labelled `good first issue` is reserved for a first-time contributor for 7 days after a claim.

### Branch names

```text
feat/<issue>-short-slug
fix/<issue>-short-slug
docs/<issue>-short-slug
test/<issue>-short-slug
```

Examples: `feat/142-tax-center`, `test/188-i18n-placeholders`.

---

## 9. Review and merge

| Change | Approval | Extra |
|---|---|---|
| Ordinary | 1 CODEOWNER | CI green |
| Money, auth, crypto, migration, remote access | 2 reviews | Security test and rollback note |
| New dependency | 1 review | Pinned version and security gate |
| Docs or translation | 1 review | Native speaker for a new language |

- First response within 3 business days.
- PR stays one concern. A refactor goes in a separate PR.
- The author does not merge their own PR, except the documented sole-maintainer exception.
- Sensitive paths follow `docs/qa/github-settings.md`.

---

## 10. Weekly 15-minute sync

Run once a week. Do not skip two weeks.

1. Open the `Blocked` view. For each item, name the blocker and the owner.
2. Open `Help Wanted`. Pick the next 3 items for the community.
3. Open `Good First`. Make sure at least 10 are Ready.
4. Check stale `In progress` items older than 14 days. Comment, then unassign if needed.
5. Check P0 items without a target date. Add a date or demote to P1.
6. Check one closed issue from last week. Does it have a test and a doc?
7. Update the pinned `Roadmap index` only if an epic was added or removed.

**Output:** 3 next items, 0 unowned blockers, 0 stale claims.

---

## 11. Monthly and quarterly

### Monthly, 60 minutes
- Close the release milestone only when every item is Done or moved.
- Update `ROADMAP.md` if the category order changed.
- Write the CHANGELOG entry for the release.
- Check the success measures in `ROADMAP.md`.

### Quarterly, 2 hours
- Re-check Israeli tax, pension and rights parameters with official sources and a year.
- Review security exceptions and expiries.
- Review accessibility evidence.
- Review the roadmap against the north star. Remove items that no longer fit.
- Check that the Project and the docs do not disagree.

---

## 12. Drift rules

- **Code and tests win** over docs. A doc that disagrees with code is a bug.
- **`roadmap.json` wins** for status, priority, size and release.
- **Issues win** for discussion, ownership and PR history.
- **The Markdown wins** for narrative and order.
- If a closed issue lacks a test or a doc, open a `type:docs` or `type:test` issue. Do not reopen silently.
- If an epic has no activity for 90 days, move it to Backlog and remove its target date.
- If a P0 is blocked for more than 5 days, escalate in the weekly sync.

---

## 13. Release checklist

- [ ] Every milestone item is Done or moved.
- [ ] `npm run qa:all` green.
- [ ] `npm run e2e:p0` green.
- [ ] `npm run restore:drill` green.
- [ ] `npm run test:security` green.
- [ ] `npm run test:a11y` green.
- [ ] CHANGELOG updated.
- [ ] Docs updated.
- [ ] Version bumped.
- [ ] Tag and release notes.
- [ ] Contributors credited.
- [ ] Post-release: watch the first nightly run.

---

## 14. Label table

### Type
| Label | Colour | Meaning |
|---|---|---|
| `roadmap` | `5319E7` | Tracked on the roadmap |
| `type:epic` | `6F42C1` | Parent issue |
| `type:feature` | `1D76DB` | New user-facing capability |
| `type:task` | `0E8A16` | Child task |
| `type:bug` | `D73A4A` | Something is wrong |
| `type:test` | `FBCA04` | Test or QA work |
| `type:docs` | `0075CA` | Documentation |
| `type:security` | `B60205` | Security or privacy |
| `type:research` | `D4C5F9` | Source research or spike |
| `type:design` | `F9D0C4` | UX or visual design |
| `type:translation` | `C2E0C6` | Hebrew or English copy |

### Area
`area:community`, `area:connections`, `area:import`, `area:cashflow`, `area:budget`, `area:goals`, `area:wealth`, `area:pension`, `area:tax`, `area:insurance`, `area:rights`, `area:planning`, `area:housing`, `area:trust`, `area:a11y`, `area:i18n`, `area:platform`, `area:insights`.

### Size
| Label | Colour | Time |
|---|---|---|
| `size:XS` | `C5DEF5` | Up to 2 hours |
| `size:S` | `BFDADC` | Half a day |
| `size:M` | `FEF2C0` | 1-3 days |
| `size:L` | `F9D0C4` | 1-2 weeks |
| `size:XL` | `E99695` | Epic, must split |

### Priority
| Label | Colour | Meaning |
|---|---|---|
| `priority:P0` | `B60205` | Now, blocks contributors or trust |
| `priority:P1` | `D93F0B` | Next 90 days |
| `priority:P2` | `FBCA04` | Later |
| `priority:P3` | `C2E0C6` | Idea, not planned |

### Difficulty
`difficulty:good-first` (`7057FF`), `difficulty:intermediate` (`008672`), `difficulty:advanced` (`5319E7`).

### Special
`help wanted`, `good first issue`, `good first test`, `needs:design`, `needs:data`, `needs:source`, `blocked`, `security`, `privacy`, `israel`, `flaky`, `needs-repro`, `breaking`, `automerge`, `deps`, `documentation`.

**Existing labels:** keep `good first test`, `flaky`, `needs-repro`, `breaking`, `automerge`, `deps`, `documentation`, `security`. They are already part of the repository policy.

---

## 15. Useful commands

```bash
# List open good first issues
gh issue list --label "good first issue" --state open

# List help wanted with no assignee
gh issue list --label "help wanted" --state open --search "no:assignee"

# Add an issue to the project
gh project item-add <project-number> --owner <owner> --url <issue-url>

# View fields
gh project field-list <project-number> --owner <owner>

# View the project
gh project view <project-number> --owner <owner>
```

If a command needs a project number you do not have, open the Project URL. The number is in the URL.

---

## 16. What not to do

- Do not duplicate status in labels, fields and docs.
- Do not create a Project draft when an Issue is the right unit.
- Do not assign more than 3 tasks to one person.
- Do not keep a task In progress without a branch.
- Do not close an epic before its child issues are Done or moved.
- Do not add a custom automation before a real repeated pain.
- Do not put real bank data, account numbers, passwords or tokens in any issue, PR or screenshot.
- Do not create an epic that depends on a financial licence, an open banking API or a universal provider connection. Rewrite it as an import, a local connector, manual entry or a checklist.
- Do not use the roadmap to promise dates to users. Use the release theme, not a promise.
