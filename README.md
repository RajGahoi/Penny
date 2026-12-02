<div dir="rtl">

<div align="center">

# Penny

**כל הכסף של הבית במקום אחד, על המחשב שלכם.**

[![Release](https://img.shields.io/github/v/release/Sergey-Bar/Penny?style=flat-square&color=5541cc)](https://github.com/Sergey-Bar/Penny/releases/latest)
[![Downloads](https://img.shields.io/github/downloads/Sergey-Bar/Penny/total?style=flat-square&color=2ea44f&label=downloads)](https://github.com/Sergey-Bar/Penny/releases)
[![CI](https://img.shields.io/github/actions/workflow/status/Sergey-Bar/Penny/ci.yml?branch=main&style=flat-square&label=tests)](https://github.com/Sergey-Bar/Penny/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=flat-square)](LICENSE)

[**הורדה**](https://github.com/Sergey-Bar/Penny/releases/latest) · [לנסות בדפדפן](https://penny-finance-demo.vercel.app) · [אתר](https://sergey-bar.github.io/Penny/) · [English README](README.en.md)

![מסך הבית של Penny עם משק בית לדוגמה](website/demo/he/home.webp)

</div>

Penny היא אפליקציית ניהול כספים למשקי בית בישראל. היא מתחברת לבנק ולכרטיסי האשראי, מושכת את התנועות כל יום ומסדרת אותן לבד. פותחים אותה ורואים כמה נכנס, כמה יצא, כמה יישאר בסוף החודש ומה מצב הפנסיה.

היא מותקנת על המחשב כמו כל תוכנה: בלי הרשמה, בלי מנוי, ובלי שרת שהנתונים שלכם נשלחים אליו. חינם וקוד פתוח (MIT), בעברית מלאה מימין לשמאל, עם ממשק באנגלית.

[לוח מפה מקומי](docs/roadmap/board.html) · [מפת דרכים](ROADMAP.he.md) · [מדריך תורם](docs/roadmap/CONTRIBUTOR-PLAYBOOK.md)

**ניווט מהיר:** [מה היא עושה](#מה-היא-עושה) · [התקנה](#התקנה) · [פרטיות](#פרטיות) · [שאלות נפוצות](#שאלות-נפוצות) · [תיעוד](#תיעוד) · [תרומה לפרויקט](#תרומה-לפרויקט)

## מה היא עושה

| | |
|---|---|
| **מושכת תנועות לבד** | 18 בנקים וחברות אשראי בישראל, בסנכרון יומי. מה שלא נתמך נכנס מקובץ Excel או CSV. |
| **מסווגת** | מזהה בתי עסק ישראליים וזוכרת את הכללים שלכם. עובד גם בלי AI. |
| **תקציב ותחזית** | כמה נשאר בכל קטגוריה, אילו חיובים עוד בדרך, ומה תהיה היתרה אחריהם. |
| **פנסיה והשקעות** | יתרות מ-8 גופי פנסיה ובתי השקעות, דמי הניהול שלכם מול השוק, ושווי נקי לאורך זמן. |
| **מוצאת כסף שהולך לאיבוד** | דמי ניהול גבוהים, ביטוח כפול, עמלות בנק והחזר מס שאולי מגיע לכם, בסכום שנתי אחד. |
| **מעדכנת בטלגרם** | סיכום שלוש פעמים בשבוע, הוצאות חדשות ותזכורת לפני חיובים. |

בנוסף: יותר מ-25 מחשבונים (משכנתא, נקודות זיכוי, שכירות מול קנייה), פרופילים לבני הבית, גישה מהטלפון ברשת הביתית וחיבור לסוכני AI. הרשימה המלאה ב[אתר](https://sergey-bar.github.io/Penny/features.html) וב-[docs/features.md](docs/features.md).

<div align="center">

| תקציב | תנועות |
|:---:|:---:|
| ![תקציב לפי קטגוריה](website/demo/he/budget.webp) | ![תנועות מכל החשבונות](website/demo/he/transactions.webp) |

</div>

## התקנה

**הכי פשוט, אפליקציית שולחן עבודה:**

1. מורידים את קובץ ההתקנה ל-Windows או ל-Mac מ[דף הגרסה האחרונה](https://github.com/Sergey-Bar/Penny/releases/latest) ומריצים אותו.
2. מחברים בנק או כרטיס אשראי, או גוררים קובץ שהורדתם מהבנק.
3. זהו. מכאן התנועות מתעדכנות כל יום.

ב-Windows האפליקציה מתעדכנת לבד. ההתקנה לא חתומה, ולכן Windows או macOS עשויים להזהיר בהפעלה הראשונה. ההוראות לכך ב-[docs/install.md](docs/install.md).

**רוצים קודם להתרשם?** [הדמו בדפדפן](https://penny-finance-demo.vercel.app) מראה משק בית בדוי, בלי להתקין כלום. אותו דבר על המחשב שלכם: `npm run demo`.

<details>
<summary><b>התקנה עם Docker (Windows, Mac, לינוקס)</b></summary>
<br>

מתקינים [Docker Desktop](https://www.docker.com/products/docker-desktop/) ומריצים:

<div dir="ltr">

```bash
# macOS / Linux
curl -fsSL https://raw.githubusercontent.com/Sergey-Bar/Penny/main/install-docker.sh | bash
```

```powershell
# Windows (PowerShell)
irm https://raw.githubusercontent.com/Sergey-Bar/Penny/main/install-docker.ps1 | iex
```

</div>

הפקודה מורידה את הגרסה האחרונה לתיקייה `~/Penny`, בונה אותה ופותחת את `http://127.0.0.1:41234`. הנתונים נשמרים ב-volume בשם `penny-data`.

כדי לעדכן מריצים את אותה פקודה שוב. היא מגבה את הנתונים לפני העדכון, וחוזרת לגרסה הקודמת אם הוא נכשל.

</details>

<details>
<summary><b>שרת ביתי תמיד-דלוק וגישה פרטית מהטלפון (לינוקס + Tailscale)</b></summary>
<br>

מריצים את Penny על מחשב לינוקס שנשאר דלוק, מצפינים את הדיסק עם LUKS, ומגיעים אליו מהטלפון בתוך ה-tailnet של Tailscale. בלי דומיין, בלי פורט ציבורי ובלי מסד נתונים בענן.

```bash
git clone --branch vX.Y.Z https://github.com/Sergey-Bar/Penny.git Penny
cd Penny
sudo bash scripts/self-host/install.sh --version vX.Y.Z \
  --host penny.tailnet-name.ts.net --users you@example.com,partner@example.com
```

הסקריפט מסרב לדיסק לא מוצפן, כותב `.env` בהרשאות `600`, מפרסם רק `127.0.0.1:41234`, מגדיר `tailscale serve` (ולא Funnel), ומתקין טיימרים יומיים לגיבוי ולבדיקה. ראו [docs/self-host-remote.md](docs/self-host-remote.md) ל-LUKS/TPM, ל-ACL של Tailscale, להעברת נתונים, לגיבויים ולשחזור.

</details>

<details>
<summary><b>הרצה מקוד המקור (למפתחים)</b></summary>
<br>

צריך Node.js 22 ומעלה.

<div dir="ltr">

```bash
git clone https://github.com/Sergey-Bar/Penny.git
cd Penny
npm install
npm run dev      # http://127.0.0.1:3000
```

</div>

שירות שרץ ברקע, גיבוי, פתרון בעיות והסרה: [docs/install.md](docs/install.md).

</details>

ייבוא קבצים מהבנק ודוח פנסיה: [docs/importing.md](docs/importing.md).

## פרטיות

- **הנתונים אצלכם.** תנועות, יתרות ותקציבים נשמרים בקובץ אחד על המחשב.
- **הסיסמה לבנק מוצפנת** (AES-256-GCM) ונשלחת רק לאתר הבנק עצמו, בזמן הסנכרון.
- **חיבורים החוצה רק אם בחרתם.** AI בענן, טלגרם וגיבוי לענן כבויים עד שמפעילים אותם. עם Ollama מקומי או בלי AI, שום תנועה לא עוזבת את המחשב. כברירת מחדל פועלת רק בדיקת עדכונים מול GitHub, ואפשר לכבות אותה.
- **האפליקציה מאזינה רק ל-`127.0.0.1`**, כלומר רק למחשב שהיא רצה עליו.
- **אפשר לבדוק.** הקוד כולו כאן, ואלפי בדיקות אוטומטיות רצות על כל שינוי. המספר המדויק מגיע מה־CI (התג בראש העמוד), לא מכותרת ידנית.

הפירוט המלא: [docs/security.md](docs/security.md).

> [!WARNING]
> משיכת נתונים אוטומטית מאתר הבנק עלולה להפר את תנאי השימוש שלו. Penny נועדה לשימוש אישי, בחשבונות שלכם ועל המחשב שלכם. **אל תפעילו אותה כשירות באינטרנט.**

## שאלות נפוצות

**זה עובד עם הבנק שלי?** הרשימה המלאה ב[אתר](https://sergey-bar.github.io/Penny/#coverage). אם הבנק לא שם, אפשר לייבא קבצים.

**יש אפליקציה לטלפון?** לא בחנות. אפשר לפתוח את Penny מהטלפון ברשת הביתית, ובוט הטלגרם מעדכן כשאתם בחוץ.

**מה קורה אם המחשב מתקלקל?** מגדירים גיבוי מוצפן לתיקייה של Google Drive,‏ OneDrive,‏ Dropbox או iCloud, ומשחזרים ממנו.

**האם חייבים AI?** לא. הסיווג, התקציב והתחזיות עובדים גם בלי. AI (Claude, או Ollama מקומי) רק משפר את הסיווג ועונה על שאלות בשפה חופשית.

עוד תשובות ב[דף השאלות](https://sergey-bar.github.io/Penny/faq.html) וב[מדריכים](https://sergey-bar.github.io/Penny/guides.html).

## תיעוד

התיעוד המלא נמצא בתיקיית [docs](docs/README.md) (באנגלית). הנפוצים:

| | |
|---|---|
| [התקנה והפעלה](docs/install.md) | כל דרכי ההתקנה, גיבוי, העברה למחשב אחר ופתרון בעיות |
| [ייבוא קבצים](docs/importing.md) | קבצי Excel ו-CSV מהבנק, ודוח פנסיה |
| [כל היכולות](docs/features.md) | הרשימה המלאה |
| [אבטחה ופרטיות](docs/security.md) | מה נשמר, מה יוצא החוצה ואיך זה מוגן |
| [חיבור סוכן AI](docs/mcp.md) | שרת MCP לקריאה בלבד |
| [בדיקות](docs/testing.md) | איך הפרויקט נבדק |

## תרומה לפרויקט

Penny היא פרויקט קוד פתוח של מפתח יחיד, וכל אחד מוזמן לשפר אותה ולהוסיף יכולות. אין צורך באישור מראש: פותחים Pull Request.

**מה שהכרחי כדי שה-PR יתקבל:**

1. **ה-CI ירוק.** הבדיקות, בדיקת הטיפוסים, ה-lint, הפורמט והכיסוי רצים אוטומטית על כל PR, גם ב-Windows.
2. **לוגיקה חדשה מגיעה עם בדיקה** (Vitest), וטקסט חדש בממשק מופיע גם ב-`he.json` וגם ב-`en.json`.
3. **שום מידע אמיתי** מהבנק, סיסמאות או צילומי מסך שמראים אותם.

להרצה מקומית לפני שליחה:

<div dir="ltr">

```bash
npx tsc --noEmit && npm run lint && npm run format:check && npm test
```

</div>

מה חסר הכי הרבה: בנקים נוספים, ספקי AI, ונתוני מס ופנסיה עם מקור רשמי. הפירוט, מפת הקוד וכל הכללים: [CONTRIBUTING.md](CONTRIBUTING.md). רעיון או תקלה: [Issues](https://github.com/Sergey-Bar/Penny/issues). על פרצת אבטחה מדווחים בפרטיות, לפי [SECURITY.md](SECURITY.md).

מה השתנה בכל גרסה: [CHANGELOG.md](CHANGELOG.md).

## רישיון ותודות

MIT. ראו [LICENSE](LICENSE) ו-[NOTICE.md](NOTICE.md).

Penny נשענת על [`israeli-bank-scrapers`](https://github.com/eshaham/israeli-bank-scrapers), שבלעדיו לא היה סנכרון בנקים, ועל [Next.js](https://nextjs.org/),‏ [`shadcn/ui`](https://ui.shadcn.com/),‏ [`better-sqlite3`](https://github.com/WiseLibs/better-sqlite3),‏ [`next-intl`](https://next-intl.dev/) ו-[BoopFace](https://github.com/CX-ArtLab/BoopFace) של CX ArtLab.

</div>
