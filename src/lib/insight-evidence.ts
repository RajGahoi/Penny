import type { Suggestion } from "./suggestions";
import type { InsightStatus } from "./insight-lifecycle";

type InsightDomain =
  | "cashflow"
  | "fees"
  | "debt"
  | "insurance"
  | "pension"
  | "portfolio"
  | "tax"
  | "subscriptions"
  | "savings"
  | "data";

type InsightImpactKind = "save" | "avoid_cost" | "risk" | "growth" | "admin";

type InsightEvidenceKind =
  "transaction" | "account" | "policy" | "asset" | "goal" | "document" | "knowledge" | "calculator";

interface InsightEvidence {
  kind: InsightEvidenceKind;
  id: string;
  label: string;
  asOf: string;
  href: string;
  quote?: string;
  formula?: string;
  confidence: number;
}

interface InsightAction {
  label: string;
  href: string;
  kind: "review" | "compare" | "calculate" | "checklist" | "export" | "dismiss";
  requiresConfirmation: boolean;
}

export interface InsightDraft {
  id: string;
  dedupeKey: string;
  domain: InsightDomain;
  title: string;
  why: string;
  evidence: InsightEvidence[];
  impactIls: number | null;
  impactKind: InsightImpactKind;
  urgency: 1 | 2 | 3 | 4 | 5;
  confidence: number;
  effortClass: "S" | "M" | "L";
  prerequisites: string[];
  action: InsightAction;
  alternatives: InsightAction[];
  tradeoffs: string[];
  expiresAt: string | null;
  qualityScore: 1 | 2 | 3 | 4 | 5;
  whatWouldChange: string;
  status?: InsightStatus | "new";
}

const qualityOf = (confidence: number): 1 | 2 | 3 | 4 | 5 =>
  confidence >= 0.85 ? 5 : confidence >= 0.7 ? 4 : confidence >= 0.5 ? 3 : 1;

const review = (href: string, label = "לבדוק"): InsightAction => ({
  label,
  href,
  kind: "review",
  requiresConfirmation: false,
});

const transactionEvidence = (
  key: string,
  label: string,
  asOf: string,
  formula: string,
  confidence: number,
  quote?: string,
): InsightEvidence => ({
  kind: "transaction",
  id: key,
  label,
  asOf,
  href: "/transactions",
  formula,
  quote,
  confidence,
});

export function suggestionToInsight(s: Suggestion, today: string): InsightDraft {
  switch (s.type) {
    case "policy": {
      const confidence = 0.7;
      return {
        id: `insight:${s.key}`,
        dedupeKey: s.key,
        domain: "insurance",
        title: `ביטוח אפשרי: ${s.name}`,
        why: `זוהו חיובים חוזרים אצל ${s.name} שלא מופיעים במערכת.`,
        evidence: [
          {
            kind: "policy",
            id: s.key,
            label: s.name,
            asOf: today,
            href: "/insurance",
            formula: `${Math.round(s.monthly)} ₪ לחודש`,
            confidence,
          },
        ],
        impactIls: Math.round(s.monthly * 12),
        impactKind: "admin",
        urgency: 3,
        confidence,
        effortClass: "M",
        prerequisites: ["אימות שם המבטח וסוג הכיסוי"],
        action: review("/insurance", "להוסיף ביטוח"),
        alternatives: [review("/calculators/clearing-house", "לבדוק כיסוי")],
        tradeoffs: ["הוספה ידנית מדויקת; אין חיבור אוטומטי"],
        expiresAt: null,
        qualityScore: qualityOf(confidence),
        whatWouldChange: "אם הביטוח כבר קיים — הוסף אותו; אם לא — בדוק את הכיסוי.",
      };
    }
    case "debt": {
      const confidence = 0.7;
      return {
        id: `insight:${s.key}`,
        dedupeKey: s.key,
        domain: "debt",
        title: `${s.debtType === "mortgage" ? "משכנתא" : "הלוואה"} שאינה במעקב: ${s.name}`,
        why: "זוהו חיובים חוזרים שלא מופיעים ברשימת ההתחייבויות.",
        evidence: [
          {
            kind: "asset",
            id: s.key,
            label: s.name,
            asOf: today,
            href: "/loans",
            formula: `${Math.round(s.monthly)} ₪ לחודש`,
            confidence,
          },
        ],
        impactIls: Math.round(s.monthly * 12),
        impactKind: "admin",
        urgency: 3,
        confidence,
        effortClass: "M",
        prerequisites: ["יתרה, ריבית ותאריך סיום"],
        action: review("/loans", "להוסיף התחייבות"),
        alternatives: [],
        tradeoffs: ["הזנה ידנית; אין חישוב לוח סילוקין"],
        expiresAt: null,
        qualityScore: qualityOf(confidence),
        whatWouldChange: "אם ההלוואה כבר במעקב — התעלם.",
      };
    }
    case "portfolio": {
      const confidence = 0.7;
      return {
        id: `insight:${s.key}`,
        dedupeKey: s.key,
        domain: "portfolio",
        title: `השקעה שאינה במעקב: ${s.name}`,
        why: "זוהו חיובים חוזרים אצל בית השקעות או ברוקר.",
        evidence: [
          {
            kind: "asset",
            id: s.key,
            label: s.name,
            asOf: today,
            href: "/investments",
            formula: `${Math.round(s.monthly)} ₪ לחודש`,
            confidence,
          },
        ],
        impactIls: Math.round(s.monthly * 12),
        impactKind: "admin",
        urgency: 3,
        confidence,
        effortClass: "M",
        prerequisites: ["שם המוצר והיתרה"],
        action: review("/investments", "להוסיף השקעה"),
        alternatives: [],
        tradeoffs: ["אין חיבור לברוקר; הזנה ידנית"],
        expiresAt: null,
        qualityScore: qualityOf(confidence),
        whatWouldChange: "אם ההשקעה כבר במעקב — התעלם.",
      };
    }
    case "fees": {
      const confidence = 0.85;
      return {
        id: `insight:${s.key}`,
        dedupeKey: s.key,
        domain: "fees",
        title: "עמלות בנק בשנה האחרונה",
        why: `נמצאו ${s.count} חיובי עמלה ב-12 החודשים האחרונים.`,
        evidence: [
          transactionEvidence(
            s.key,
            "חיובי עמלה",
            today,
            `${Math.round(s.yearly)} ₪ בשנה`,
            confidence,
          ),
        ],
        impactIls: Math.round(s.yearly),
        impactKind: "save",
        urgency: 4,
        confidence,
        effortClass: "S",
        prerequisites: ["פירוט עמלות מהבנק"],
        action: review("/calculators/bank-fees", "לבדוק עמלות"),
        alternatives: [review("/transactions", "לפתוח תנועות")],
        tradeoffs: ["ייתכן שהעמלות מוצדקות; יש לאמת מול התעריף"],
        expiresAt: null,
        qualityScore: qualityOf(confidence),
        whatWouldChange: "אם העמלות נמוכות מהתעריף או שהחשבון פטור — סמן כלא רלוונטי.",
      };
    }
    case "interest": {
      const confidence = 0.85;
      return {
        id: `insight:${s.key}`,
        dedupeKey: s.key,
        domain: "debt",
        title: "ריבית על יתרת חובה",
        why: "זוהו חיובי ריבית על משיכת יתר או יתרת חובה.",
        evidence: [
          transactionEvidence(
            s.key,
            "ריבית חובה",
            today,
            `${Math.round(s.yearly)} ₪ בשנה`,
            confidence,
          ),
        ],
        impactIls: Math.round(s.yearly * 2),
        impactKind: "avoid_cost",
        urgency: 5,
        confidence,
        effortClass: "M",
        prerequisites: ["יתרת החוב והריבית"],
        action: review("/loans", "לבדוק את החוב"),
        alternatives: [review("/calculators/debt", "לתכנן סילוק")],
        tradeoffs: ["סילוק מהיר מפחית ריבית אך מצמצם נזילות"],
        expiresAt: null,
        qualityScore: qualityOf(confidence),
        whatWouldChange: "אם הריבית כבר טופלה או שהחוב נסגר — סמן כבוצע.",
      };
    }
    case "fx": {
      const confidence = 0.85;
      return {
        id: `insight:${s.key}`,
        dedupeKey: s.key,
        domain: "fees",
        title: 'עמלות מט"ח',
        why: 'נמצאו עמלות המרה או עסקאות חו"ל.',
        evidence: [
          transactionEvidence(
            s.key,
            'עמלות מט"ח',
            today,
            `${Math.round(s.yearly)} ₪ בשנה`,
            confidence,
          ),
        ],
        impactIls: Math.round(s.yearly),
        impactKind: "avoid_cost",
        urgency: 3,
        confidence,
        effortClass: "S",
        prerequisites: ['פירוט עסקאות חו"ל'],
        action: review("/transactions", "לבדוק עסקאות"),
        alternatives: [],
        tradeoffs: ["עמלה חלקית נגבית על ידי מנפיק הכרטיס"],
        expiresAt: null,
        qualityScore: qualityOf(confidence),
        whatWouldChange: 'אם העמלה נמוכה או שאין כרטיס חו"ל — סמן כלא רלוונטי.',
      };
    }
    case "duplicate": {
      const confidence = 0.7;
      return {
        id: `insight:${s.key}`,
        dedupeKey: s.key,
        domain: "cashflow",
        title: `חיוב כפול אפשרי: ${s.name}`,
        why: "אותו סכום ואותו בית עסק הופיעו פעמיים בטווח של יום.",
        evidence: [
          transactionEvidence(
            s.key,
            s.name,
            s.date,
            `${Math.round(s.amount)} ₪`,
            confidence,
            `${s.date} · ${Math.round(s.amount)} ₪`,
          ),
        ],
        impactIls: Math.round(s.amount),
        impactKind: "avoid_cost",
        urgency: 4,
        confidence,
        effortClass: "S",
        prerequisites: ["בדיקת אסמכתא מול בית העסק"],
        action: review("/transactions", "לבדוק את החיוב"),
        alternatives: [],
        tradeoffs: ["ייתכן שמדובר בשני חיובים לגיטימיים"],
        expiresAt: null,
        qualityScore: qualityOf(confidence),
        whatWouldChange: "אם שני החיובים לגיטימיים — סמן כלא רלוונטי.",
      };
    }
    case "price": {
      const confidence = 0.9;
      return {
        id: `insight:${s.key}`,
        dedupeKey: s.key,
        domain: "subscriptions",
        title: `שינוי מחיר במנוי: ${s.name}`,
        why: "המחיר החודשי עלה לעומת החיוב הקודם.",
        evidence: [
          transactionEvidence(
            s.key,
            s.name,
            today,
            `${Math.round(s.from)} → ${Math.round(s.to)} ₪`,
            confidence,
          ),
        ],
        impactIls: Math.round((s.to - s.from) * 12),
        impactKind: "avoid_cost",
        urgency: 4,
        confidence,
        effortClass: "S",
        prerequisites: ["בדיקת תנאי המנוי"],
        action: review("/recurring", "לבדוק את המנוי"),
        alternatives: [],
        tradeoffs: ["ביטול עלול לאבד הטבה או שירות"],
        expiresAt: null,
        qualityScore: qualityOf(confidence),
        whatWouldChange: "אם השינוי צפוי או מוצדק — סמן כלא רלוונטי.",
      };
    }
    case "payday": {
      const confidence = 0.8;
      return {
        id: `insight:${s.key}`,
        dedupeKey: s.key,
        domain: "cashflow",
        title: "יום משכורת שונה",
        why: `המשכורת נוטה להיכנס ביום ${s.day} לחודש.`,
        evidence: [transactionEvidence(s.key, "משכורת", today, `יום ${s.day}`, confidence)],
        impactIls: null,
        impactKind: "admin",
        urgency: 2,
        confidence,
        effortClass: "S",
        prerequisites: [],
        action: review("/settings/general", "לעדכן יום משכורת"),
        alternatives: [],
        tradeoffs: ["שינוי יום החודש משפיע על התקציב והתחזית"],
        expiresAt: null,
        qualityScore: qualityOf(confidence),
        whatWouldChange: "אם יום המשכורת כבר מעודכן — התעלם.",
      };
    }
    case "rule": {
      const confidence = 0.8;
      return {
        id: `insight:${s.key}`,
        dedupeKey: s.key,
        domain: "data",
        title: `קטגוריה חוזרת: ${s.merchant}`,
        why: `העסק סווג ידנית ל-${s.categoryName} ${s.count} פעמים.`,
        evidence: [transactionEvidence(s.key, s.merchant, today, `${s.count} תיקונים`, confidence)],
        impactIls: null,
        impactKind: "admin",
        urgency: 2,
        confidence,
        effortClass: "S",
        prerequisites: [],
        action: review("/rules", "ליצור חוק"),
        alternatives: [],
        tradeoffs: ["חוק שגוי עלול לסווג תנועות אחרות"],
        expiresAt: null,
        qualityScore: qualityOf(confidence),
        whatWouldChange: "אם החוק כבר קיים — התעלם.",
      };
    }
    case "fxMarkup": {
      const confidence = 0.8;
      return {
        id: `insight:${s.key}`,
        dedupeKey: s.key,
        domain: "fees",
        title: 'פער המרה בעסקאות חו"ל',
        why: `המרה מעל שער השוק בכ-${s.avgPct.toFixed(2)}% ב-${s.count} עסקאות.`,
        evidence: [
          transactionEvidence(s.key, "פער המרה", today, `${Math.round(s.total)} ₪`, confidence),
        ],
        impactIls: Math.round(s.total),
        impactKind: "avoid_cost",
        urgency: 4,
        confidence,
        effortClass: "S",
        prerequisites: ["שער חליפין ליום העסקה"],
        action: review("/transactions", "לבדוק עסקאות"),
        alternatives: [],
        tradeoffs: ["פער המרה הוא חלק מתנאי הכרטיס"],
        expiresAt: null,
        qualityScore: qualityOf(confidence),
        whatWouldChange: "אם הפער נמוך או שהכרטיס פטור — סמן כלא רלוונטי.",
      };
    }
    case "leak": {
      const confidence = 0.6;
      return {
        id: `insight:${s.key}`,
        dedupeKey: s.key,
        domain: "cashflow",
        title: `הוצאות קטנות חוזרות: ${s.name}`,
        why: `${s.count} חיובים קטנים ב-30 הימים האחרונים.`,
        evidence: [
          transactionEvidence(s.key, s.name, today, `${Math.round(s.monthly)} ₪ בחודש`, confidence),
        ],
        impactIls: Math.round(s.monthly * 12),
        impactKind: "save",
        urgency: 2,
        confidence,
        effortClass: "S",
        prerequisites: [],
        action: review("/transactions", "לבדוק הוצאות"),
        alternatives: [review("/budget", "להגדיר תקציב")],
        tradeoffs: ["הוצאה קטנה עשויה להיות חשובה; אין להסיק אוטומטית"],
        expiresAt: null,
        qualityScore: qualityOf(confidence),
        whatWouldChange: "אם ההוצאות מכוונות — סמן כלא רלוונטי.",
      };
    }
    case "taxRefund": {
      const confidence = 0.6;
      return {
        id: `insight:${s.key}`,
        dedupeKey: s.key,
        domain: "tax",
        title: `בדיקת החזר מס ${s.year}`,
        why:
          s.reason === "twoEmployers"
            ? `נמצאו ${s.payers} מעסיקים באותה שנת מס.`
            : `נמצאו ${s.months} חודשי משכורת מתוך שנה מלאה.`,
        evidence: [
          transactionEvidence(
            s.key,
            `שנת מס ${s.year}`,
            today,
            s.reason === "twoEmployers" ? `${s.payers} מעסיקים` : `${s.months} חודשים`,
            confidence,
          ),
        ],
        impactIls: 3000,
        impactKind: "save",
        urgency: 3,
        confidence,
        effortClass: "M",
        prerequisites: ["טופס 106"],
        action: review("/calculators/credit-points", "לבדוק זכאות"),
        alternatives: [review("/calculators/lost-money", "לבדוק זכויות")],
        tradeoffs: ["אומדן גס; אינו קביעה של רשות המסים"],
        expiresAt: null,
        qualityScore: qualityOf(confidence),
        whatWouldChange: "אם כבר הוגשה בקשה או שאין זכאות — סמן כלא רלוונטי.",
      };
    }
    case "spike": {
      const confidence = 0.7;
      return {
        id: `insight:${s.key}`,
        dedupeKey: s.key,
        domain: "cashflow",
        title: `חריגה בקטגוריה: ${s.category}`,
        why: `ההוצאה החודשית גבוהה ב-${s.pct}% מהממוצע ב-3 החודשים הקודמים.`,
        evidence: [
          transactionEvidence(
            s.key,
            s.category,
            today,
            `${Math.round(s.current)} ₪ מול ${Math.round(s.avg)} ₪`,
            confidence,
          ),
        ],
        impactIls: Math.round((s.current - s.avg) * 3),
        impactKind: "avoid_cost",
        urgency: 3,
        confidence,
        effortClass: "S",
        prerequisites: [],
        action: review("/transactions", "לבדוק את הקטגוריה"),
        alternatives: [review("/budget", "לעדכן תקציב")],
        tradeoffs: ["חריגה חד-פעמית אינה מגמה"],
        expiresAt: null,
        qualityScore: qualityOf(confidence),
        whatWouldChange: "אם ההוצאה מתוכננת או חד-פעמית — סמן כלא רלוונטי.",
      };
    }
    case "emergency": {
      const confidence = 0.8;
      return {
        id: `insight:${s.key}`,
        dedupeKey: s.key,
        domain: "savings",
        title: "קרן חירום מתחת ל-3 חודשים",
        why: `יש כיסוי של ${s.months} חודשי מחיה בלבד.`,
        evidence: [
          {
            kind: "account",
            id: s.key,
            label: "נזילות",
            asOf: today,
            href: "/fi",
            formula: `${s.months} חודשים · יעד ${Math.round(s.target)} ₪`,
            confidence,
          },
        ],
        impactIls: Math.round(s.target),
        impactKind: "risk",
        urgency: 5,
        confidence,
        effortClass: "M",
        prerequisites: ["הוצאות מחיה חודשיות"],
        action: review("/fi", "לתכנן קרן חירום"),
        alternatives: [review("/budget", "לבדוק תקציב")],
        tradeoffs: ["הגדלת נזילות מפחיתה השקעה"],
        expiresAt: null,
        qualityScore: qualityOf(confidence),
        whatWouldChange: "אם הנזילות גדלה או שההוצאות קטנו — עדכן.",
      };
    }
    case "idle": {
      const confidence = 0.8;
      return {
        id: `insight:${s.key}`,
        dedupeKey: s.key,
        domain: "savings",
        title: "מזומן מעל כרית הביטחון",
        why: `יתרת עו"ש גבוהה מהנדרש בחודש ב-${Math.round(s.amount)} ₪.`,
        evidence: [
          {
            kind: "account",
            id: s.key,
            label: 'עו"ש',
            asOf: today,
            href: "/net-worth",
            formula: `${Math.round(s.amount)} ₪ מעל ${Math.round(s.buffer)} ₪`,
            confidence,
          },
        ],
        impactIls: Math.round(s.amount * 0.04),
        impactKind: "growth",
        urgency: 2,
        confidence,
        effortClass: "M",
        prerequisites: ["צורכי נזילות"],
        action: review("/investments", "לשקול הקצאה"),
        alternatives: [review("/fi", "לתכנן")],
        tradeoffs: ["השקעה כרוכה בסיכון; אין הבטחת תשואה"],
        expiresAt: null,
        qualityScore: qualityOf(confidence),
        whatWouldChange: "אם המזומן מיועד להוצאה קרובה — סמן כלא רלוונטי.",
      };
    }
    default:
      return assertNever(s);
  }
}

function assertNever(value: never): never {
  throw new Error(`Unhandled suggestion type: ${JSON.stringify(value)}`);
}

export interface SelectInsightsOptions {
  limit?: number;
  perDomain?: number;
  minQuality?: number;
}

const effortWeight: Record<InsightDraft["effortClass"], number> = { S: 1, M: 2, L: 3 };

const scoreOf = (insight: InsightDraft) =>
  ((Math.max(0, insight.impactIls ?? 0) + 1) * insight.urgency * insight.confidence) /
  effortWeight[insight.effortClass];

export function selectInsights(
  drafts: InsightDraft[],
  options: SelectInsightsOptions = {},
): InsightDraft[] {
  const limit = options.limit ?? 3;
  const perDomain = options.perDomain ?? 2;
  const minQuality = options.minQuality ?? 3;
  const seen = new Set<string>();
  const perDomainCount = new Map<InsightDomain, number>();
  const selected: InsightDraft[] = [];

  const ranked = drafts
    .filter((draft) => draft.evidence.length > 0 && draft.qualityScore >= minQuality)
    .slice()
    .sort((a, b) => scoreOf(b) - scoreOf(a));

  for (const draft of ranked) {
    if (selected.length >= limit) break;
    if (seen.has(draft.dedupeKey)) continue;
    const domainCount = perDomainCount.get(draft.domain) ?? 0;
    if (domainCount >= perDomain) continue;
    seen.add(draft.dedupeKey);
    perDomainCount.set(draft.domain, domainCount + 1);
    selected.push(draft);
  }
  return selected;
}
