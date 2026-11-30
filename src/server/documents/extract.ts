import "server-only";

import { extractText, getDocumentProxy } from "unpdf";
import { aiSupportsImages, completeAI } from "@/server/ai/ask";
import { redact } from "@/server/lib/redact";
import { getGlobalSetting } from "@/server/db/queries/settings";
import { israelToday } from "@/server/lib/date-utils";
import { getTaxPack } from "@/lib/tax-pack";
import { sniffFileKind, decodeStatementText } from "@/lib/csv";
import { sniffImageType } from "@/lib/text-import";
import { statementRows } from "@/lib/file-import";
import { parsePensionReport } from "@/lib/pension-report";
import { parsePensionReportCsv } from "@/lib/pension-report-csv";
import type {
  DocumentEvidence,
  DocumentExtraction,
  DocumentKind,
  ProposedInsurancePolicy,
  ProposedReceipt,
  ProposedTaxForm,
  ProposedTransaction,
} from "@/lib/documents";
import type { PensionReport } from "@/lib/pension-report";

const MAX_AI_TEXT = 24_000;

export interface ExtractInput {
  kind: DocumentKind;
  name: string;
  mime: string;
  bytes: Uint8Array;
  /** Explicit per-file consent for a cloud AI call. */
  consent: boolean;
}

const empty = (kind: DocumentKind): DocumentExtraction => ({
  kind,
  confidence: 0,
  evidence: [],
  fields: {},
  warnings: [],
  needsConsent: false,
  usedAI: false,
  manual: false,
});

const aiDisabled = () =>
  process.env.PENNY_PIP_KILL === "1" || (getGlobalSetting("ai_provider") ?? "none") === "none";

/** Pulls the first JSON object out of a model reply, which often wraps it in prose or a fence. */
function jsonObject(raw: string): Record<string, unknown> | null {
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    const value: unknown = JSON.parse(raw.slice(start, end + 1));
    if (!value || typeof value !== "object" || Array.isArray(value)) return null;
    return value as Record<string, unknown>;
  } catch {
    return null;
  }
}

const str = (v: unknown, max = 160): string | null =>
  typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null;

const num = (v: unknown): number | null => {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : Number(String(v).replace(/[^\d.-]/g, ""));
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : null;
};

const iso = (v: unknown): string | null =>
  typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) ? v : null;

function proposedTransactions(value: unknown, confidence: number): ProposedTransaction[] {
  if (!Array.isArray(value)) return [];
  const out: ProposedTransaction[] = [];
  for (const item of value.slice(0, 500)) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    const date = iso(row.date);
    const description = str(row.description, 200);
    const amount = num(row.amount);
    if (!date || !description || amount == null || amount === 0) continue;
    const kind =
      row.kind === "income"
        ? "income"
        : row.kind === "expense"
          ? "expense"
          : amount < 0
            ? "expense"
            : "income";
    out.push({
      date,
      description,
      amount: Math.abs(amount),
      kind,
      confidence: num(row.confidence) ?? confidence,
    });
  }
  return out;
}

function evidenceOf(value: unknown): DocumentEvidence[] {
  if (!Array.isArray(value)) return [];
  return value.slice(0, 8).flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const e = item as Record<string, unknown>;
    const label = str(e.label, 80);
    if (!label) return [];
    return [
      {
        label,
        quote: str(e.quote, 240) ?? undefined,
        page: typeof e.page === "number" ? e.page : undefined,
      },
    ];
  });
}

/** A dated money line in a PDF's text, for the deterministic statement pass. */
function statementFromText(text: string, confidence = 0.64): ProposedTransaction[] {
  const out: ProposedTransaction[] = [];
  const lineRe =
    /(?:^|\n)\s*(?:(\d{4}-\d{2}-\d{2})|(\d{1,2})[./](\d{1,2})[./](\d{2,4}))\s+(.{2,120}?)\s+(-?[\d,]+(?:\.\d{1,2})?)\s*(?:₪|ש"ח|ILS)?\s*(?=\n|$)/g;
  for (const match of text.matchAll(lineRe)) {
    let date = match[1] ?? "";
    if (!date) {
      const day = Number(match[2]);
      const month = Number(match[3]);
      const rawYear = Number(match[4]);
      const year = rawYear < 100 ? 2000 + rawYear : rawYear;
      date = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    }
    const description = match[5].replace(/\s+/g, " ").trim();
    const amount = num(match[6]);
    if (!iso(date) || !description || amount == null || amount === 0) continue;
    out.push({
      date,
      description: description.slice(0, 200),
      amount: Math.abs(amount),
      kind: amount < 0 ? "expense" : "income",
      confidence,
    });
    if (out.length >= 500) break;
  }
  return out;
}

const STATEMENT_SYSTEM = `You read a bank or card statement and list every money movement.
Reply with ONLY JSON: {"confidence":0..1,"transactions":[{"date":"YYYY-MM-DD","description":"merchant or payee","amount":number,"kind":"expense"|"income","confidence":0..1,"page":number}],"evidence":[{"label":"...","quote":"...","page":number}]}.
amount is positive; kind gives the direction. Skip balances, totals and headers. Never invent a row.`;

const PENSION_SYSTEM = `You read a pension / gemel / hishtalmut report. Reply with ONLY JSON:
{"confidence":0..1,"report":{"asOf":"YYYY-MM-DD","member":"","source":"","totalSavings":0,"summary":{"totalSavings":0},"products":[{"type":"pension"|"keren_hishtalmut"|"kupat_gemel","name":"","provider":"","policyNumber":"","balance":0}],"insurance":[]},"evidence":[...]}.
Use only numbers printed in the report. The products must add up to totalSavings.`;

const INSURANCE_SYSTEM = `You read an insurance policy. Reply with ONLY JSON:
{"confidence":0..1,"policy":{"name":"","kind":"life|health|car|home|disability|other","provider":"","monthlyPremium":0,"renewalMonth":"YYYY-MM","policyNumber":"","startDate":"YYYY-MM-DD","endDate":"YYYY-MM-DD","coverage":0,"deductible":0,"insured":"","notes":""},"evidence":[...]}.`;

const RECEIPT_SYSTEM = `You read a receipt or invoice. Reply with ONLY JSON:
{"confidence":0..1,"receipt":{"merchant":"","date":"YYYY-MM-DD","amount":0,"currency":"ILS"},"evidence":[{"label":"total","quote":"..."}]}.`;

const TAX_SYSTEM = `You read an Israeli Form 106 or tax document. Reply with ONLY JSON:
{"confidence":0..1,"tax":{"year":2025,"form":"106","employer":"","grossIncome":0,"taxableIncome":0,"taxWithheld":0,"nationalInsurance":0,"credits":0},"evidence":[...]}.`;

async function pdfText(bytes: Uint8Array): Promise<string | null> {
  try {
    const pdf = await getDocumentProxy(bytes);
    const text = (await extractText(pdf, { mergePages: true })).text.trim();
    return text || null;
  } catch {
    return null;
  }
}

function textOf(bytes: Uint8Array): string {
  try {
    return decodeStatementText(bytes);
  } catch {
    return new TextDecoder().decode(bytes);
  }
}

function policyFrom(value: unknown, _confidence: number): ProposedInsurancePolicy | null {
  if (!value || typeof value !== "object") return null;
  const p = value as Record<string, unknown>;
  const name = str(p.name, 120);
  const premium = num(p.monthlyPremium ?? p.premium);
  if (!name || premium == null) return null;
  const kind = str(p.kind, 30) ?? "other";
  return {
    name,
    kind: kind as ProposedInsurancePolicy["kind"],
    provider: str(p.provider, 80),
    monthlyPremium: Math.max(0, premium),
    renewalMonth: /^\d{4}-\d{2}$/.test(String(p.renewalMonth ?? ""))
      ? String(p.renewalMonth)
      : null,
    policyNumber: str(p.policyNumber, 60),
    startDate: iso(p.startDate),
    endDate: iso(p.endDate),
    coverage: num(p.coverage),
    deductible: num(p.deductible),
    insured: str(p.insured, 80),
    agentName: str(p.agentName, 80),
    agentPhone: str(p.agentPhone, 40),
    notes: str(p.notes, 600),
  } as ProposedInsurancePolicy;
}

function receiptFrom(value: unknown, confidence: number): ProposedReceipt | null {
  if (!value || typeof value !== "object") return null;
  const r = value as Record<string, unknown>;
  const merchant = str(r.merchant, 160);
  const amount = num(r.amount);
  const date = iso(r.date);
  if (!merchant || amount == null || amount <= 0 || !date) return null;
  return {
    merchant,
    date,
    amount,
    currency: str(r.currency, 8) ?? "ILS",
    transactionId: null,
    matchConfidence: confidence,
  };
}

function taxFrom(value: unknown, _confidence: number): ProposedTaxForm | null {
  if (!value || typeof value !== "object") return null;
  const t = value as Record<string, unknown>;
  const year = num(t.year);
  const form = t.form === "106" ? "106" : "other";
  if (year == null || year < 2000 || year > 2100) return null;
  return {
    year: Math.round(year),
    form,
    employer: str(t.employer, 120),
    grossIncome: num(t.grossIncome),
    taxableIncome: num(t.taxableIncome),
    taxWithheld: num(t.taxWithheld),
    nationalInsurance: num(t.nationalInsurance),
    credits: num(t.credits),
  };
}

async function aiObject(
  system: string,
  text: string,
  image?: { base64: string; mediaType: "image/jpeg" | "image/png" | "image/gif" | "image/webp" },
): Promise<Record<string, unknown> | null> {
  if (aiDisabled()) return null;
  const prompt = image
    ? "Read the attached image. Reply with the JSON object only."
    : `Text:\n${redact(text.slice(0, MAX_AI_TEXT))}`;
  const reply = await completeAI(system, prompt, 4000, image).catch(() => null);
  return reply ? jsonObject(reply) : null;
}

function finish(extraction: DocumentExtraction): DocumentExtraction {
  extraction.confidence = Math.max(0, Math.min(1, extraction.confidence));
  extraction.evidence = extraction.evidence.slice(0, 8);
  extraction.warnings = [...new Set(extraction.warnings)].slice(0, 8);
  return extraction;
}

/**
 * Deterministic first: CSV/XLSX statements and JSON/CSV pension reports are read on this machine.
 * A PDF with a text layer is read locally too. Images and layouts that need a model are sent only
 * with explicit per-file consent, and never when the AI is off.
 */
export async function extractDocument(input: ExtractInput): Promise<DocumentExtraction> {
  const { kind, name, bytes, consent } = input;
  const base = empty(kind);
  const imageType = sniffImageType(bytes);
  base.usedAI = false;

  if (imageType) {
    if (kind !== "receipt") base.warnings.push("image_read_as_receipt");
    if (!consent) return finish({ ...base, kind: "receipt", needsConsent: true });
    if (!aiSupportsImages() || aiDisabled()) {
      return finish({ ...base, kind: "receipt", manual: true, warnings: ["vision_unavailable"] });
    }
    const data = await aiObject(RECEIPT_SYSTEM, "", {
      base64: Buffer.from(bytes).toString("base64"),
      mediaType: imageType,
    });
    const receipt = receiptFrom(data?.receipt, num(data?.confidence) ?? 0.7);
    const extraction: DocumentExtraction = {
      ...base,
      kind: "receipt",
      usedAI: true,
      confidence: num(data?.confidence) ?? (receipt ? 0.72 : 0),
      evidence: evidenceOf(data?.evidence),
      fields: receipt
        ? { merchant: receipt.merchant, date: receipt.date, amount: receipt.amount }
        : {},
      receipt: receipt ?? undefined,
    };
    if (!receipt) extraction.warnings.push("could_not_read_receipt");
    return finish(extraction);
  }

  const fileKind = sniffFileKind(bytes);

  if (kind === "statement" && (fileKind === "xlsx" || fileKind === "xls" || fileKind === "text")) {
    try {
      const { rows, skipped } = await statementRows(bytes, name);
      const transactions = rows.map((row) => ({
        ...row,
        kind: row.amount < 0 ? ("expense" as const) : ("income" as const),
        confidence: 0.92,
      }));
      return finish({
        ...base,
        confidence: transactions.length ? 0.92 : 0,
        fields: { rows: transactions.length, skipped },
        transactions,
        evidence: [{ label: "file", quote: name }],
        warnings: skipped ? ["skipped_rows"] : [],
      });
    } catch {
      // An unusual export: fall through to text/AI.
    }
  }

  if (kind === "pension_report" && (fileKind === "text" || /\.json$/i.test(name))) {
    const raw = textOf(bytes).trim();
    if (raw.startsWith("{")) {
      try {
        const report = parsePensionReport(JSON.parse(raw));
        if (typeof report !== "string") {
          return finish({
            ...base,
            confidence: 0.93,
            fields: {
              asOf: report.asOf,
              member: report.member,
              products: report.products.length,
              totalSavings: report.totalSavings,
            },
            pension: report,
            evidence: [{ label: "file", quote: name }],
          });
        }
      } catch {
        // Not JSON: try the CSV parser.
      }
    }
    const report = parsePensionReportCsv(raw);
    if (typeof report !== "string") {
      return finish({
        ...base,
        confidence: 0.9,
        fields: {
          asOf: report.asOf,
          member: report.member,
          products: report.products.length,
          totalSavings: report.totalSavings,
        },
        pension: report,
        evidence: [{ label: "file", quote: name }],
      });
    }
  }

  const text = fileKind === "pdf" ? await pdfText(bytes) : fileKind === "text" ? textOf(bytes) : "";

  if (fileKind === "pdf" && !text) {
    return finish({
      ...base,
      manual: true,
      warnings: ["scanned_pdf_no_text_layer"],
    });
  }

  if (kind === "statement" && text) {
    const transactions = statementFromText(text);
    if (transactions.length) {
      return finish({
        ...base,
        confidence: 0.64,
        fields: { rows: transactions.length },
        transactions,
        evidence: [{ label: "text", quote: transactions[0]?.description }],
      });
    }
  }

  if (kind === "receipt" && text) {
    const lines = text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const totalLine = lines.find((l) => /total|סהכ|לתשלום/i.test(l));
    const amount = totalLine ? num(totalLine.match(/-?[\d,]+(?:\.\d{1,2})?/)?.[0]) : null;
    const dateLine = lines.find((l) => /\d{1,2}[./]\d{1,2}[./]\d{2,4}/.test(l));
    const rawDate = dateLine?.match(/(\d{1,2})[./](\d{1,2})[./](\d{2,4})/);
    const receipt: ProposedReceipt | null =
      amount != null && rawDate
        ? {
            merchant: lines[0].slice(0, 120),
            date: `${Number(rawDate[3]) < 100 ? 2000 + Number(rawDate[3]) : Number(rawDate[3])}-${rawDate[2].padStart(2, "0")}-${rawDate[1].padStart(2, "0")}`,
            amount,
            currency: "ILS",
            transactionId: null,
          }
        : null;
    if (receipt) {
      return finish({
        ...base,
        confidence: 0.55,
        fields: { merchant: receipt.merchant, date: receipt.date, amount: receipt.amount },
        receipt,
        evidence: totalLine ? [{ label: "total", quote: totalLine }] : [],
      });
    }
  }

  if (!consent) {
    return finish({
      ...base,
      needsConsent: kind !== "other",
      manual: kind === "other",
      warnings: ["needs_ai_consent"],
    });
  }

  const system =
    kind === "statement"
      ? STATEMENT_SYSTEM
      : kind === "pension_report"
        ? PENSION_SYSTEM
        : kind === "insurance_policy"
          ? INSURANCE_SYSTEM
          : kind === "receipt"
            ? RECEIPT_SYSTEM
            : kind === "tax_form"
              ? TAX_SYSTEM
              : null;
  if (!system) {
    return finish({ ...base, manual: true, warnings: ["unsupported_kind"] });
  }
  if (aiDisabled()) {
    return finish({ ...base, manual: true, warnings: ["ai_off"] });
  }

  const data = await aiObject(system, text ?? "");
  if (!data) {
    return finish({ ...base, manual: true, warnings: ["ai_failed"] });
  }
  const confidence = num(data.confidence) ?? 0.7;
  const evidence = evidenceOf(data.evidence);
  const extraction: DocumentExtraction = {
    ...base,
    usedAI: true,
    confidence,
    evidence,
  };

  if (kind === "statement") {
    extraction.transactions = proposedTransactions(data.transactions, confidence);
    extraction.fields = { rows: extraction.transactions.length };
  } else if (kind === "pension_report") {
    const report = data.report ?? data;
    if (report && typeof report === "object" && !Array.isArray(report)) {
      const normalized = normalizePension(report as Record<string, unknown>, name);
      const parsed = parsePensionReport(normalized);
      if (typeof parsed !== "string") {
        extraction.pension = parsed as PensionReport;
        extraction.fields = {
          asOf: parsed.asOf,
          member: parsed.member,
          products: parsed.products.length,
          totalSavings: parsed.totalSavings,
        };
      } else {
        extraction.warnings.push(parsed);
      }
    }
  } else if (kind === "insurance_policy") {
    extraction.insurancePolicy = policyFrom(data.policy, confidence) ?? undefined;
  } else if (kind === "receipt") {
    extraction.receipt = receiptFrom(data.receipt, confidence) ?? undefined;
  } else if (kind === "tax_form") {
    const tax = taxFrom(data.tax, confidence);
    if (tax) {
      const pack = getTaxPack(tax.year);
      extraction.taxForm = tax;
      extraction.fields = {
        year: tax.year,
        form: tax.form,
        employer: tax.employer ?? null,
        grossIncome: tax.grossIncome ?? null,
        taxWithheld: tax.taxWithheld ?? null,
      };
      extraction.warnings.push(pack ? "tax_pack_found" : "no_tax_pack_for_year");
    }
  }

  if (
    !extraction.transactions?.length &&
    !extraction.pension &&
    !extraction.insurancePolicy &&
    !extraction.receipt &&
    !extraction.taxForm
  ) {
    extraction.manual = true;
    extraction.warnings.push("could_not_extract");
  }
  return finish(extraction);
}

function normalizePension(raw: Record<string, unknown>, fileName: string): Record<string, unknown> {
  const products = Array.isArray(raw.products)
    ? raw.products.map((item) => {
        const p = (item ?? {}) as Record<string, unknown>;
        return {
          type: p.type ?? "pension",
          name: p.name ?? "Pension product",
          provider: p.provider ?? "",
          policyNumber: String(p.policyNumber ?? ""),
          balance: p.balance ?? 0,
          feeDeposit: p.feeDeposit ?? 0,
          feeBalance: p.feeBalance ?? 0,
          ...p,
        };
      })
    : [];
  const total = num(
    raw.totalSavings ?? (raw.summary as Record<string, unknown> | undefined)?.totalSavings,
  );
  const sum = products.reduce((s, p) => s + (num(p.balance) ?? 0), 0);
  return {
    ...raw,
    asOf: iso(raw.asOf) ?? israelToday(),
    source: str(raw.source, 120) ?? "document",
    file: fileName,
    summary: {
      ...(typeof raw.summary === "object" ? raw.summary : {}),
      totalSavings: total ?? sum,
    },
    products,
  };
}
