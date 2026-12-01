<div dir="rtl">

<div align="center">

# Penny

**כל הכסף של הבית במקום אחד, על המחשב שלכם.**

[![Release](https://img.shields.io/github/v/release/Sergey-Bar/Penny?style=flat-square&color=5541cc)](https://github.com/Sergey-Bar/Penny/releases/latest)
[![Downloads](https://img.shields.io/github/downloads/Sergey-Bar/Penny/total?style=flat-square&color=2ea44f&label=downloads)](https://github.com/Sergey-Bar/Penny/releases)
[![CI](https://img.shields.io/github/actions/workflow/status/Sergey-Bar/Penny/ci.yml?branch=main&style=flat-square&label=tests)](https://github.com/Sergey-Bar/Penny/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=flat-square)](LICENSE)

[**הורדה**](https://github.com/Sergey-Bar/Penny/releases/latest) · [לנסות בדפדפן](https://penny-finance-demo.vercel.app) · [אתר](https://sergey-bar.github.io/Penny/) · [English](README.en.md)

![מסך הבית של Penny עם משק בית לדוגמה](website/demo/he/home.webp)

</div>

Penny מתחברת לבנק ולכרטיסי האשראי שלכם, מושכת את התנועות כל יום ומסדרת אותן לבד. פותחים אותה ורואים כמה נכנס, כמה יצא, כמה יישאר בסוף החודש ומה מצב הפנסיה.

היא מותקנת על המחשב כמו כל תוכנה. אין הרשמה, אין מנוי, ואין שרת שהנתונים שלכם נשלחים אליו. חינם וקוד פתוח.

## מה היא עושה

| | |
|---|---|
| **מושכת תנועות לבד** | 18 בנקים וחברות אשראי בישראל, בסנכרון יומי. מה שלא נתמך נכנס מקובץ Excel או CSV. |
| **מסווגת** | מזהה בתי עסק ישראליים וזוכרת את הכללים שלכם. עובד גם בלי AI. |
| **תקציב ותחזית** | כמה נשאר בכל קטגוריה, אילו חיובים עוד בדרך, ומה תהיה היתרה אחריהם. |
| **פנסיה והשקעות** | יתרות מ-8 גופי פנסיה ובתי השקעות, דמי הניהול שלכם מול השוק, ושווי נקי לאורך זמן. |
| **מוצאת כסף שהולך לאיבוד** | דמי ניהול גבוהים, ביטוח כפול, עמלות בנק והחזר מס שאולי מגיע לכם, בסכום שנתי אחד. |
| **מעדכנת בטלגרם** | סיכום שלוש פעמים בשבוע, הוצאות חדשות ותזכורת לפני חיובים. |

יש גם יותר מ-25 מחשבונים (משכנתא, נקודות זיכוי, שכירות מול קנייה), פרופילים לבני הבית, גישה מהטלפון ברשת הביתית וחיבור לסוכני AI. הרשימה המלאה ב[אתר](https://sergey-bar.github.io/Penny/features.html) או ב-[docs/features.md](docs/features.md).

<div align="center">

| תקציב | תנועות |
|:---:|:---:|
| ![תקציב לפי קטגוריה](website/demo/he/budget.webp) | ![תנועות מכל החשבונות](website/demo/he/transactions.webp) |

</div>

## התקנה

1. מורידים את קובץ ההתקנה ל-Windows או ל-Mac מ[דף הגרסה האחרונה](https://github.com/Sergey-Bar/Penny/releases/latest) ומריצים אותו.
2. מחברים בנק או כרטיס אשראי, או גוררים קובץ שהורדתם מהבנק.
3. זהו. מכאן התנועות מתעדכנות כל יום.

ב-Windows האפליקציה מתעדכנת לבד.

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

התקנה מקוד המקור ופתרון בעיות: [docs/install.md](docs/install.md). ייבוא קבצים ודוח פנסיה: [docs/importing.md](docs/importing.md).

## פרטיות

- **הנתונים אצלכם.** תנועות, יתרות ותקציבים נשמרים בקובץ אחד על המחשב.
- **הסיסמה לבנק מוצפנת** (AES-256-GCM) ונשלחת רק לאתר הבנק עצמו, בזמן הסנכרון.
- **חיבורים החוצה רק אם בחרתם.** AI בענן, טלגרם וגיבוי לענן כבויים עד שמפעילים אותם. עם Ollama מקומי או בלי AI, שום תנועה לא עוזבת את המחשב. כברירת מחדל פועלת רק בדיקת עדכונים מול GitHub, ואפשר לכבות אותה.
- **אפשר לבדוק.** הקוד כולו כאן, ויותר מ-1,200 בדיקות אוטומטיות רצות על כל שינוי.

הפירוט המלא: [docs/security.md](docs/security.md).

> [!WARNING]
> משיכת נתונים אוטומטית מאתר הבנק עלולה להפר את תנאי השימוש שלו. Penny נועדה לשימוש אישי, בחשבונות שלכם ועל המחשב שלכם. **אל תפעילו אותה כשירות באינטרנט.**

## שאלות

**זה עובד עם הבנק שלי?** הרשימה המלאה ב[אתר](https://sergey-bar.github.io/Penny/#coverage). אם הבנק לא שם, אפשר לייבא קבצים.

**יש אפליקציה לטלפון?** לא בחנות. אפשר לפתוח את Penny מהטלפון ברשת הביתית, ובוט הטלגרם מעדכן כשאתם בחוץ.

**מה קורה אם המחשב מתקלקל?** מגדירים גיבוי מוצפן לתיקייה של Google Drive,‏ OneDrive,‏ Dropbox או iCloud, ומשחזרים ממנו.

עוד תשובות ב[דף השאלות](https://sergey-bar.github.io/Penny/faq.html) וב[מדריכים](https://sergey-bar.github.io/Penny/guides.html).

## רוצים לעזור?

דיווח על תקלה או רעיון: [Issues](https://github.com/Sergey-Bar/Penny/issues). קוד: [CONTRIBUTING.md](CONTRIBUTING.md). הכי חסרים בנקים נוספים, ספקי AI ונתוני מס עם מקור רשמי. על פרצת אבטחה מדווחים בפרטיות, לפי [SECURITY.md](SECURITY.md).

מה השתנה בכל גרסה: [CHANGELOG.md](CHANGELOG.md).

## רישיון ותודות

MIT. ראו [LICENSE](LICENSE) ו-[NOTICE.md](NOTICE.md).

Penny נשענת על [`israeli-bank-scrapers`](https://github.com/eshaham/israeli-bank-scrapers), שבלעדיו לא היה סנכרון בנקים, ועל [Next.js](https://nextjs.org/),‏ [`shadcn/ui`](https://ui.shadcn.com/),‏ [`better-sqlite3`](https://github.com/WiseLibs/better-sqlite3),‏ [`next-intl`](https://next-intl.dev/) ו-[BoopFace](https://github.com/CX-ArtLab/BoopFace) של CX ArtLab.

</div>
