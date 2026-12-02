# Contributor playbook

**In one line:** Pick one task, claim it, fork, build, test, open a small PR, and let CI and review do the rest.

**בעברית:** בחר משימה אחת, קח אותה, עשה fork, בנה, בדוק, פתח PR קטן, ותן ל-CI ולסקירה לעשות את השאר.

---

## Part 1 - עברית

### 0. לפני שמתחילים

- קרא את `CODE_OF_CONDUCT.md`.
- קרא את `CONTRIBUTING.md` או `CONTRIBUTING.en.md`.
- יש לך Node.js 22 ומעלה.
- יש לך GitHub account.
- אין לך נתוני בנק אמיתיים בסביבת העבודה.

### 1. בחר משימה

| אם יש לך | בחר |
|---|---|
| 30-120 דקות | `good first issue` מתוך [GOOD-FIRST-ISSUES](GOOD-FIRST-ISSUES.md) |
| יום | `P1` מתוך [FEATURES.he](FEATURES.he.md), "פרוסה ראשונה" |
| שבוע | אפיק שלם, אבל פצל ל-3 תתי-issues קודם |

**אל תתחיל אפיק שלם.** אפיק הוא ל-2 שבועות. PR ראשון הוא משימה אחת.

### 2. קח את המשימה

כתוב ב-Issue:

```md
### אני לוקח את זה

- GitHub:
- ניסיון:
- תוכנית (3 שורות):
- זמן משוער:
- בעזרה עם:
```

- Maintainer משייך תוך 3 ימי עסקים.
- אם לא קיבלת תשובה, תייג בעדינות.
- אם לא התחלת תוך 7 ימים, הספר נשאר פתוח לאחרים.
- אם אתה צריך לוותר, כתוב. זה בסדר.

### 3. Fork ו-clone

```bash
git clone https://github.com/<your-user>/Penny.git
cd Penny
git remote add upstream https://github.com/Sergey-Bar/Penny.git
npm install
npm run demo
```

`npm run demo` מרים משק בית בדוי. הוא לא נוגע בנתונים אמיתיים. אם אתה רוצה לפתח:

```bash
npm run dev
```

האפליקציה רצה על `http://127.0.0.1:3000`.

### 4. צור ענף

```bash
git checkout -b feat/<issue>-short-slug
```

דוגמאות:
- `feat/142-tax-center`
- `fix/188-calendar-overflow`
- `test/201-i18n-placeholders`
- `docs/210-contributor-guide`

### 5. ממש

- קרא את הקובץ לפני שאתה משנה.
- חפש דפוסים דומים בקוד.
- אל תוסיף תלות בלי לבדוק שהיא כבר בשימוש.
- אל תוסיף `any` בלי הערה שמסבירה למה.
- טקסט UI נכנס ל-`src/i18n/messages/he.json` וגם ל-`en.json`.
- לוגיקה טהורה נכנסת ל-`src/lib/` או `src/server/`, לא ל-route.
- נתיב חדש נשאר דק. הלוגיקה בשרת או ב-lib.
- מיגרציה היא קובץ חדש עם המספר הבא. לא עורכים מיגרציה שיצאה.
- הערות מסבירות למה, לא מה.
- אין em dash בקוד, commits או docs.
- אין שמות מתחרים בטקסט UI.

### 6. בדוק

**בכל שינוי:**

```bash
npm run typecheck
npm run lint
npm run format:check
npm test
```

**לפני PR:**

```bash
npm run qa:all
```

זה מריץ typegen, typecheck, lint, format, knip, OpenAPI, test focus, security gate, coverage ו-component coverage.

**לפי סוג שינוי:**

| שינוי | פקודה נוספת |
|---|---|
| לוגיקה טהורה | `npm run test:changed` |
| רכיב | `npm run test:components` |
| נתיב API | `npm run check:openapi` ו-`npm run test:contract` |
| מיגרציה | `npm run test:ops` ו-`npm run restore:drill` |
| P0, ייבוא, auth, גיבוי | `npm run e2e:p0` |
| נגישות | `npm run test:a11y` |
| אבטחה | `npm run test:security` |
| תרגום | `npm test -- tests/i18n.test.ts` |

**אם הכיסוי יורד:** הוסף בדיקה. אל תעלה את הרף כדי לעבור.

**אם בדיקה נכשלת:** אל תוסיף retry כדי להסתיר. תקן או פתח Issue `flaky`.

### 7. פתח PR

```bash
git add <files>
git commit -m "feat: add tax center sale estimate"
git push -u origin feat/<issue>-short-slug
```

פתח PR אל `main` עם התבנית:

- מה ולמה, במשפט או שניים.
- קישור: `Closes #123`.
- איך בדקת: unit, component, contract, e2e, ידני.
- צילומי מסך: עברית ואנגלית, בהיר וכהה, אם יש UI.
- סיכון: משתמש, כסף, אבטחה.
- Rollback, אם רלוונטי.

**PR טוב:**
- נושא אחד.
- פחות מ-400 שורות שינוי, אם אפשר.
- בלי שינויי עיצוב לא קשורים.
- בלי קובץ מחיקה לא מוסבר.
- בלי סודות, טוקנים או נתונים אמיתיים.

### 8. סקירה ומיזוג

- PR ראשון מ-fork עשוי לחכות לאישור Maintainer כדי להריץ CI. זה נורמלי.
- תגובה ראשונה תוך 3 ימי עסקים.
- אם יש הערות, תקן באותו ענף. אל תפתח PR חדש.
- CI חייב להיות ירוק.
- שינוי בנתיבי אמון, הצפנה, גיבוי או מיגרציה דורש סקירה נוספת.
- אחרי מיזוג, מחק את הענף.
- Maintainer מטפל ב-Release. אתה לא צריך לתייג גרסה.

### 9. אם נתקעת

- 20 דקות בלי התקדמות: כתוב ב-Issue מה ניסית ומה השגיאה.
- 60 דקות בלי התקדמות: עצור, בקש עזרה, או החלף משימה.
- אל תישאר לבד עם בעיה. זו לא חולשה, זה תהליך.

### 10. נתיב לא-קוד

| נתיב | מה עושים | איפה |
|---|---|---|
| בדיקות | Windows, Mac, Linux, מובייל, התקנה | Issue `type:test` |
| תרגום | עברית, אנגלית, RTL, מונחים | `he.json`, `en.json` |
| Fixtures | קובץ בנק סינתטי, לא אמיתי | `tests/fixtures/` |
| מקורות | מס, פנסיה, זכויות, עם שנה וקישור | `docs/roadmap/` |
| נגישות | מקלדת, קורא מסך, ניגודיות | `e2e/a11y.spec.ts` |
| Triage | שחזור באג, תיוג, כפילות | Issues |
| Docs | מדריך, צילום, FAQ | `docs/` |
| Design | מסך, מצב ריק, מובייל | Issue `type:design` |

### 11. סולם תורמים

| שלב | מה צריך |
|---|---|
| Contributor | PR אחד ממוזג |
| Trusted contributor | 3 PRs ממוזגים, 0 באגי P0 |
| Reviewer | 5 סקירות, הכרת `docs/qa/` |
| Maintainer | החלטה משותפת, אמון, זמינות |

אין תארים. יש אחריות.

---

## Part 2 - English

### 0. Before you start

- Read `CODE_OF_CONDUCT.md`.
- Read `CONTRIBUTING.en.md`.
- Use Node.js 22 or newer.
- Have a GitHub account.
- Keep real bank data out of your working copy.

### 1. Pick one task

| Time | Pick |
|---|---|
| 30-120 minutes | A `good first issue` from [GOOD-FIRST-ISSUES](GOOD-FIRST-ISSUES.md) |
| One day | A `P1` "first slice" from [FEATURES.en](FEATURES.en.md) |
| One week | An epic, but split it into 3 child issues first |

**Do not start with a whole epic.** An epic is two weeks. A first PR is one task.

### 2. Claim it

Comment on the issue:

```md
### I want this

- GitHub:
- Experience:
- Plan (3 lines):
- ETA:
- Need help with:
```

- A maintainer assigns within 3 business days.
- No reply? Ping politely.
- No branch within 7 days? The issue stays open for others.
- Need to drop it? Comment. That is fine.

### 3. Fork and clone

```bash
git clone https://github.com/<your-user>/Penny.git
cd Penny
git remote add upstream https://github.com/Sergey-Bar/Penny.git
npm install
npm run demo
```

`npm run demo` creates a made-up household. It never touches real data. To develop:

```bash
npm run dev
```

The app runs at `http://127.0.0.1:3000`.

### 4. Branch

```bash
git checkout -b feat/<issue>-short-slug
```

Examples:
- `feat/142-tax-center`
- `fix/188-calendar-overflow`
- `test/201-i18n-placeholders`
- `docs/210-contributor-guide`

### 5. Build

- Read the file before changing it.
- Look for a similar pattern in the codebase.
- Do not add a dependency without checking that the project already uses it.
- No `any` without a comment explaining why.
- UI copy goes in both `src/i18n/messages/he.json` and `en.json`.
- Pure logic goes in `src/lib/` or `src/server/`, not in a route.
- A route stays thin. Logic lives in the server or lib.
- A migration is a new file with the next number. Never edit a shipped migration.
- Comments explain why, not what.
- No em dash in code, commits or docs.
- No competitor names in UI copy.

### 6. Test

**Every change:**

```bash
npm run typecheck
npm run lint
npm run format:check
npm test
```

**Before a PR:**

```bash
npm run qa:all
```

This runs typegen, typecheck, lint, format, knip, OpenAPI, test focus, security gate, coverage and component coverage.

**By change type:**

| Change | Extra command |
|---|---|
| Pure logic | `npm run test:changed` |
| Component | `npm run test:components` |
| API route | `npm run check:openapi` and `npm run test:contract` |
| Migration | `npm run test:ops` and `npm run restore:drill` |
| P0, import, auth, backup | `npm run e2e:p0` |
| Accessibility | `npm run test:a11y` |
| Security | `npm run test:security` |
| Translation | `npm test -- tests/i18n.test.ts` |

**If coverage drops:** add the test. Do not raise the floor to pass.

**If a test fails:** do not hide it with a retry. Fix it or open a `flaky` issue.

### 7. Open a PR

```bash
git add <files>
git commit -m "feat: add tax center sale estimate"
git push -u origin feat/<issue>-short-slug
```

Open a PR against `main` with the template:

- What and why in one or two sentences.
- Link: `Closes #123`.
- How you tested: unit, component, contract, e2e, manual.
- Screenshots: Hebrew and English, light and dark, if there is UI.
- Risk: user, money, security.
- Rollback, when relevant.

**A good PR:**
- One concern.
- Under about 400 changed lines when possible.
- No unrelated formatting changes.
- No unexplained deletion.
- No secrets, tokens or real data.

### 8. Review and merge

- A first PR from a fork may wait for a maintainer to approve CI. This is normal.
- First response within 3 business days.
- Fix review comments on the same branch. Do not open a new PR.
- CI must be green.
- Trust, crypto, backup or migration paths need an extra review.
- Delete the branch after merge.
- A maintainer handles the release. You do not tag a version.

### 9. If you get stuck

- 20 minutes without progress: comment in the issue with the error and what you tried.
- 60 minutes without progress: stop, ask for help, or switch tasks.
- Do not sit alone with a problem. That is process, not weakness.

### 10. Non-code paths

| Path | What you do | Where |
|---|---|---|
| Testing | Windows, Mac, Linux, mobile, install | `type:test` issue |
| Translation | Hebrew, English, RTL, glossary | `he.json`, `en.json` |
| Fixtures | A synthetic bank file, never real | `tests/fixtures/` |
| Sources | Tax, pension, rights, with year and link | `docs/roadmap/` |
| Accessibility | Keyboard, screen reader, contrast | `e2e/a11y.spec.ts` |
| Triage | Reproduce, label, close duplicates | Issues |
| Docs | Guide, screenshot, FAQ | `docs/` |
| Design | Screen, empty state, mobile | `type:design` issue |

### 11. Contributor ladder

| Step | Requires |
|---|---|
| Contributor | One merged PR |
| Trusted contributor | 3 merged PRs, 0 P0 bugs |
| Reviewer | 5 reviews, knows `docs/qa/` |
| Maintainer | Shared decision, trust, availability |

No titles. Responsibility.

---

## Appendix: PR test plan

```md
## What changed

## Risk
- User-visible:
- Data or money:
- Security:

## How it was tested
- Unit:
- Component:
- Contract or route:
- E2E:
- Manual:

## Coverage
- `npm run test:coverage`:
- New or changed files:
- Diff coverage:

## Screenshots
- Hebrew and English:
- Light and dark:
- Mobile and desktop:

## Security impact
- Authz manifest changed: yes or no
- New input validated: yes or no
- New secret handling: yes or no

## Rollback
```

## Appendix: what not to do

- Do not commit real bank data, account numbers, passwords or tokens.
- Do not add a test without an assertion.
- Do not use `.only`.
- Do not add an unexplained `.skip` or `.todo`.
- Do not hide a failure with a retry.
- Do not mix a refactor with a feature.
- Do not change a migration that already shipped.
- Do not raise a coverage or performance budget to make CI pass.
- Do not copy competitor names, prose or proprietary structures.
- Do not promise a feature date in a comment.
