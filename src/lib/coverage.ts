export interface CoverageInput {
  transactions: number;
  accounts: number;
  pension: number;
  investments: number;
  insurance: number;
  goals: number;
}

interface CoverageDomain {
  key: keyof CoverageInput;
  label: string;
  count: number;
  weight: number;
  status: "complete" | "empty";
  hint: string;
}

export interface CoverageScore {
  score: number;
  complete: boolean;
  domains: CoverageDomain[];
  missing: string[];
}

const DOMAINS: {
  key: keyof CoverageInput;
  label: string;
  weight: number;
  hint: string;
}[] = [
  {
    key: "transactions",
    label: "תנועות",
    weight: 25,
    hint: "ייבא קובץ או הזן תנועות כדי להתחיל.",
  },
  {
    key: "accounts",
    label: "חשבונות ונזילות",
    weight: 20,
    hint: "חבר חשבון או הוסף יתרה ידנית.",
  },
  {
    key: "pension",
    label: "פנסיה וחיסכון",
    weight: 20,
    hint: "ייבא דוח פנסיוני או הוסף מוצר.",
  },
  {
    key: "investments",
    label: "השקעות",
    weight: 15,
    hint: "הוסף תיק או נכס להשקעה.",
  },
  {
    key: "insurance",
    label: "ביטוח",
    weight: 10,
    hint: "הוסף פוליסה או ייבא דוח סוכן.",
  },
  {
    key: "goals",
    label: "יעדים",
    weight: 10,
    hint: "הגדר יעד אחד לפחות.",
  },
];

export function coverageScore(input: CoverageInput): CoverageScore {
  const domains = DOMAINS.map((domain) => {
    const count = Math.max(0, Math.trunc(input[domain.key] ?? 0));
    return {
      key: domain.key,
      label: domain.label,
      count,
      weight: domain.weight,
      status: count > 0 ? ("complete" as const) : ("empty" as const),
      hint: domain.hint,
    };
  });
  const score = domains.reduce(
    (total, domain) => total + (domain.status === "complete" ? domain.weight : 0),
    0,
  );
  return {
    score,
    complete: score === 100,
    domains,
    missing: domains.filter((domain) => domain.status === "empty").map((domain) => domain.label),
  };
}
