<div dir="rtl">

# תרומה ל-Penny

[English](CONTRIBUTING.en.md) · [README](README.md)

תודה שאתם רוצים לעזור. Penny היא פרויקט קוד פתוח של מפתח יחיד, וכל אחד מוזמן לשפר אותה ולהוסיף יכולות, בלי לבקש רשות. היא מטפלת בנתוני בנק של אנשים, ולכן הרף הוא: **נכון, פרטי ונבדק.**

מחפשים משימה ראשונה? ראו [ROADMAP.he.md](ROADMAP.he.md) ו-[docs/roadmap/GOOD-FIRST-ISSUES.md](docs/roadmap/GOOD-FIRST-ISSUES.md).

## בקצרה

1. עושים Fork, פותחים ענף, משנים, ופותחים Pull Request אל `main`.
2. דואגים שה-CI ירוק. PR נכנס רק כשכל הבדיקות עוברות.
3. שומרים על PR קטן ועל נושא אחד, ומתארים בתבנית מה ולמה.

ליכולת גדולה כדאי לפתוח קודם [Issue](https://github.com/Sergey-Bar/Penny/issues), כדי להסכים על הכיוון לפני שמשקיעים זמן. לתיקון קטן אין צורך בדיון.

## הכנת סביבה

<div dir="ltr">

```bash
git clone https://github.com/<you>/Penny.git
cd Penny
npm install
npm run dev        # http://127.0.0.1:3000
```

</div>

צריך Node.js 22 ומעלה. כדי לנסות את האפליקציה על משק בית בדוי בלי לגעת בנתונים אמיתיים: `npm run demo`.

## לפני שפותחים PR

מריצים מה שה-CI מריץ:

<div dir="ltr">

```bash
npx tsc --noEmit        # טיפוסים
npm run lint            # אפס אזהרות
npm run format:check    # Prettier; לתיקון: npm run format
npm test                # Vitest
npm run knip            # קבצים, ייצואים ותלויות שלא בשימוש
npm run test:components # React Testing Library + happy-dom + axe
npm run test:fuzz       # property and fuzz tests
npm run e2e:p0          # שער ה-P0; המסמך docs/qa/p0-flows.md
npm run e2e             # E2E מלא לשינוי P0, ייבוא או auth
```

</div>

הפירמידה המלאה, הבעלים, כללי נתוני הבדיקה ומדיניות ה-flake נמצאים ב-[docs/testing.md](docs/testing.md).
מפת מסעות ה-P0 נמצאת ב-[docs/qa/p0-flows.md](docs/qa/p0-flows.md); מסע כסף, נתונים או גישה חדש נרשם שם לפני שנכתב לו spec.
נתיב חדש חייב להיות מוצהר ב-`tests/fixtures/route-policy.ts`; בדיקת המניפסט ומטריצת ההרשאות ייכשלו עד שיוצהר.

כשרלוונטי גם: `npx playwright test` (בדיקות מקצה לקצה, לא חובה לשינוי קטן) ו-`npm run check:anonymity` (ראו בהמשך).

ה-CI מריץ גם את הבדיקות על **Windows**, רצפת כיסוי (ו-90% כיסוי בשורות שהשתנו, `npm run check:diff-coverage`), בדיקת תלויות ובניית Docker. אם הכיסוי יורד כי לקוד החדש אין בדיקות, ה-CI נכשל: מוסיפים בדיקות.

## מאיפה כדאי להתחיל

- **בנק:** מוסיפים ל-`BANK_PROVIDERS` ב-`src/lib/types.ts` וממפים ב-`src/server/scrapers/index.ts`.
- **ספק AI:** ממשים את `AIProvider` מ-`src/server/ai/types.ts` ורושמים ב-`src/server/ai/factory.ts`.
- **מספרים ישראליים:** מדרגות מס, תקרות ושיעורים נמצאים ב-`src/lib/il-defaults.ts`, כל אחד עם שנה ומקור. עדכון עם מקור רשמי יתקבל בשמחה.
- **שפה:** מוסיפים `<locale>.json` ב-`src/i18n/messages/` עם המפתחות של `en.json`, ורושמים ב-`src/i18n/routing.ts`.
- **פורמט קובץ של בנק:** ראו [docs/importing.md](docs/importing.md).

## מפת הקוד

<div dir="ltr">

```
Penny/
├── src/
│   ├── app/              Next.js App Router: pages (home, transactions, budget, fi,
│   │                     investments, calculators, learn, settings, setup, profiles…) and api/
│   ├── components/       UI by area: home, dashboard, transactions, calculators, fi,
│   │                     settings, setup, profiles, a11y, layout, ui (shared primitives)
│   ├── content/          Knowledge-center guides
│   ├── i18n/messages/    he.json and en.json
│   ├── lib/              Pure, tested logic: budgets, pacing, tax, pension, mortgage,
│   │                     Israeli defaults with sources (il-defaults.ts), Pip
│   └── server/
│       ├── ai/           Claude, Ollama and CLI-agent providers
│       ├── bot/          Telegram bot
│       ├── db/           SQLite, numbered migrations, queries
│       ├── scrapers/     Bank and card sync
│       ├── pension/      Pension and savings sync
│       └── lib/          Encryption, dedupe, transfer detection, import folder
├── tests/                Vitest unit tests
├── e2e/                  Playwright end-to-end tests
├── desktop/              Electron desktop shell and installer
├── docker/               Egress-proxy add-on for docker-compose.yml
├── docs/                 Longer docs
├── scripts/              Setup, backup, demo, MCP server, screenshot capture
├── website/              The public site (GitHub Pages)
└── data/                 Database and key (gitignored)
```

</div>

נתיבי ה-API ב-`src/app/api` נשארים דקים; הלוגיקה יושבת ב-`src/server/` וב-`src/lib/`. שינוי במסד הנתונים הוא קובץ מיגרציה **חדש** ב-`src/server/db/migrations/`, ולעולם לא עורכים מיגרציה שכבר יצאה. גרסת Next.js כאן שונה מהמוכר, ולכן קראו את [AGENTS.md](AGENTS.md) לפני שימוש ב-API של Next מהזיכרון.

## כללים

- TypeScript במצב strict. בלי `any` בלי הערה שמסבירה למה.
- כל פונקציה טהורה חדשה מקבלת בדיקת Vitest.
- טקסט בממשק נכנס גם ל-`he.json` וגם ל-`en.json`. בטקסט העברי לא משתמשים בשם המוצר.
- הודעות commit לפי Conventional Commits: `feat:`,‏ `fix:`,‏ `docs:`,‏ `refactor:`,‏ `test:`,‏ `chore:`.
- הערות בקוד מסבירות *למה*, לא *מה*. בלי מקף ארוך (em dash) בקוד, ב-commit ובתיעוד.
- טקסט בממשק לא מזכיר מתחרים בשמם.
- לעולם לא מעלים נתוני בנק אמיתיים, סיסמאות, מספרי חשבון או צילומי מסך שמראים אותם.
- כל דבר ששולח נתונים מחוץ למחשב הוא בהסכמה ומכובה כברירת מחדל.

## אנונימיות

הערות מחקר מגיעות לא פעם ממוצרים, יועצים, פורומים או דוחות בתשלום בעלי שם. לא מעתיקים לריפוזיטורי שמות, ניסוחים או מבנים קנייניים. כותבים את הממצא במילים שלכם, מציינים את המקור רק ביומן המחקר הפרטי, ומשאירים את שם המוצר מחוץ לקוד, לבדיקות, להערות, לתיעוד, לטקסט הממשק ולהודעות ה-commit.

הבדיקה קוראת ביטויים מגובבים (SHA-256) מ-`PENNY_ANON_TERM_HASHES`, ובאופן אופציונלי ביטויים גלויים מ-`PENNY_ANON_TERMS`. ב-CI הסוד מוגדר; בלעדיו הבדיקה מדווחת שאין ביטויים מוגדרים ועוברת. לכן היא לא תתפוס הכול אצלכם מקומית, אבל ב-CI כן.

<div dir="ltr">

```bash
npm run check:anonymity        # scan tracked files
npm run check:anonymity:diff   # scan only added lines
```

</div>

אם הבדיקה מוצאת התאמה, מנסחים מחדש את השורה. לא מוסיפים חריג לרשימה כדי להשתיק שם מקור אמיתי.

## אבטחה

מצאתם פרצה? מדווחים בפרטיות לפי [SECURITY.md](SECURITY.md), לא ב-Issue ציבורי.

</div>
