const faq = {
  he: {
    title: "שאלות נפוצות",
    desc: "תשובות ברורות על פרטיות, חיבור חשבונות, שימוש ב-Penny והתקנה.",
    h1: "שאלות נפוצות.",
    lead: "תשובות קצרות על חיבור חשבונות, פרטיות, עלויות והשימוש היומיומי.",
    topics: [
      {
        id: "privacy",
        h: "פרטיות ואבטחה",
        questions: [
          [
            "זה בטוח לתת לאפליקציה את הסיסמה לבנק?",
            "הסיסמה נשמרת רק במחשב שלכם, מוצפנת ב-AES-256-GCM, ונשלחת רק לאתר הבנק בזמן הסנכרון. אין שרת של Penny שהיא עוברת דרכו. אפשר להפעיל נעילת אפליקציה עם סיסמה; כשהיא נעולה, מפתח ההצפנה לא נשמר על הדיסק בלי הסיסמה. הקוד פתוח לבדיקה.",
          ],
          [
            "לאן הנתונים שלי הולכים?",
            "התנועות, התקציבים והיתרות נשמרים במסד נתונים במחשב שלכם. מידע יוצא רק לפי חיבורים שתבחרו להפעיל, למשל בנקאות פתוחה, AI בענן או טלגרם. <a href=\"privacy.html\">תרשים הפרטיות</a> מפרט מה עובר בכל חיבור.",
          ],
          [
            "מה קורה אם המחשב מתקלקל?",
            "אפשר להגדיר גיבוי אוטומטי מוצפן לתיקייה שמסונכרנת עם Google Drive, ‏OneDrive, ‏Dropbox או iCloud. הגיבוי נפתח רק עם סיסמת הגיבוי שלכם, ואפשר לשחזר ממנו את הנתונים ואת חיבורי החשבונות.",
          ],
          [
            "מותר לסנכרן נתונים מאתר הבנק?",
            "משיכת נתונים מאתר הבנק עלולה להיות כפופה לתנאי השימוש שלו. Penny מיועדת לשימוש אישי בחשבונות שלכם, במחשב שלכם, ולא להפעלה כשירות עבור אחרים.",
          ],
        ],
      },
      {
        id: "accounts",
        h: "חיבור חשבונות",
        questions: [
          [
            "זה עובד עם הבנק שלי?",
            "סנכרון אוטומטי זמין ל-18 בנקים וחברות אשראי בישראל, וגם דרך בנקאות פתוחה. יתרות פנסיה והשקעות מסתנכרנות מאלטשולר שחם, הפניקס, אקסלנס טרייד, כלל, הראל, מיטב, מנורה ומגדל. אפשר גם לייבא קובץ CSV או Excel, או להדביק טבלה.",
          ],
          [
            "צריך לכבות אימות דו־שלבי כדי לחבר בנק?",
            "לא. Penny תומכת בקוד חד־פעמי בחלק מהחיבורים, והדרך משתנה בין בנקים. אם הסנכרון לא מסתדר עם מנגנון האימות של הבנק, השאירו אותו פעיל והשתמשו בבנקאות פתוחה כשהחשבון נתמך, או ייבאו תנועות מקובץ CSV או Excel.",
          ],
        ],
      },
      {
        id: "using-penny",
        h: "שימוש ועלות",
        questions: [
          [
            "כמה זה עולה?",
            "Penny חינמית וקוד פתוח ברישיון MIT, בלי מנוי ובלי פרסומות. שימוש ב-AI בענן, אם תבחרו בו, עשוי להיות מחויב בנפרד לפי התעריף של הספק או של כלי ה-AI.",
          ],
          [
            "יש אפליקציה לטלפון?",
            "אין אפליקציה בחנות. אפשר לפתוח את Penny בטלפון דרך הרשת הביתית, לאחר שמפעילים את הגישה במפורש ומגדירים נעילה. מחוץ לבית, בוט הטלגרם יכול לשלוח עדכונים.",
          ],
          [
            "צריך להבין במחשבים?",
            "לא. ב-Windows וב-Mac מורידים קובץ התקנה ומפעילים אותו, בלי טרמינל. למערכות אחרות יש הוראות התקנה נפרדות.",
          ],
        ],
      },
      {
        id: "telegram",
        h: "בוט הטלגרם",
        questions: [
          [
            "מה בוט הטלגרם עושה?",
            "הוא שולח סיכום בימי ראשון, שלישי וחמישי בבוקר, עדכון על הוצאות חדשות אחרי סנכרון, תזכורות לפני חיובים והתראה כשחיבור לבנק מפסיק לעבוד. אפשר גם לבקש תמונת מצב, לסווג תנועות, לשמור הודעת SMS על חיוב או להפעיל סנכרון. הבוט עונה רק לצ'אט שהוגדר.",
          ],
        ],
      },
    ],
  },
  en: {
    title: "Frequently asked questions",
    desc: "Clear answers about privacy, account connections, using Penny and getting started.",
    h1: "Frequently asked questions.",
    lead: "Straight answers about connecting accounts, privacy, cost and everyday use.",
    topics: [
      {
        id: "privacy",
        h: "Privacy and security",
        questions: [
          [
            "Is it safe to give the app my bank password?",
            "The password is stored only on your computer, encrypted with AES-256-GCM, and sent only to your bank's website during a sync. It never passes through a Penny server. You can enable an app lock; while it is locked, the encryption key is not stored on disk without your passphrase. The code is open for inspection.",
          ],
          [
            "Where does my data go?",
            "Transactions, budgets and balances are stored in a database on your computer. Data leaves only through connections you choose to enable, such as open banking, cloud AI or Telegram. The <a href=\"privacy.html\">privacy diagram</a> shows what each connection transfers.",
          ],
          [
            "What if my computer breaks?",
            "You can set up an automatic encrypted backup in a folder synced by Google Drive, OneDrive, Dropbox or iCloud. It opens only with your backup passphrase, and you can restore your data and account connections from it.",
          ],
          [
            "Is it allowed to sync data from my bank's website?",
            "Collecting data from a bank's website may be subject to its terms of service. Penny is for personal use with your own accounts, on your own computer, and not for running as a service for others.",
          ],
        ],
      },
      {
        id: "accounts",
        h: "Connecting accounts",
        questions: [
          [
            "Does it work with my bank?",
            "Automatic sync is available for 18 Israeli banks and card companies, and through open banking. Pension and investment balances sync from Altshuler Shaham, Phoenix, Excellence Trade, Clal, Harel, Meitav, Menora and Migdal. You can also import a CSV or Excel file, or paste a table.",
          ],
          [
            "Do I need to turn off two-factor authentication to connect a bank?",
            "No. Penny supports one-time codes for some connections, and the process varies by bank. If sync cannot work with your bank's authentication method, keep it enabled and use open banking if your account is supported, or import transactions from a CSV or Excel file.",
          ],
        ],
      },
      {
        id: "using-penny",
        h: "Using Penny and cost",
        questions: [
          [
            "How much does it cost?",
            "Penny is free and open source under the MIT license, with no subscription or ads. Cloud AI, if you choose to use it, may be billed separately at the provider's or AI tool's rates.",
          ],
          [
            "Is there a phone app?",
            "There is no app-store app. You can open Penny on your phone over your home network after explicitly enabling access and setting a lock. Away from home, the Telegram bot can send updates.",
          ],
          [
            "Do I need to be technical?",
            "No. On Windows and Mac, download and run the installer; no terminal is needed. Other systems have separate install instructions.",
          ],
        ],
      },
      {
        id: "telegram",
        h: "Telegram bot",
        questions: [
          [
            "What does the Telegram bot do?",
            "It sends a summary on Sunday, Tuesday and Thursday mornings, updates about new expenses after a sync, reminders before bills and an alert if a bank connection stops working. You can also ask for a snapshot, sort transactions, save a forwarded card-charge SMS or start a sync. It answers only the chat you configured.",
          ],
        ],
      },
    ],
  },
};

export default faq;
