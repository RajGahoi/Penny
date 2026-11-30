import type { PensionReport } from "./pension-report";
import type { InsurancePolicy } from "./types";

export type DocumentKind =
  "statement" | "pension_report" | "insurance_policy" | "receipt" | "tax_form" | "other";

export type DocumentStatus =
  "pending" | "extracting" | "needs_review" | "approved" | "rejected" | "failed";

export interface InboxDocument {
  id: number;
  fileName: string;
  originalName: string;
  mime: string;
  size: number;
  kind: DocumentKind;
  status: DocumentStatus;
  confidence: number | null;
  error: string | null;
  createdAt: string;
  consent?: boolean;
  usedAi?: boolean;
}

export interface DocumentEvidence {
  label: string;
  quote?: string;
  page?: number;
}

export interface ProposedTransaction {
  date: string;
  description: string;
  amount: number;
  kind: "expense" | "income";
  confidence: number;
}

export interface ProposedInsurancePolicy {
  name: string;
  kind: InsurancePolicy["kind"];
  provider?: string | null;
  monthlyPremium: number;
  renewalMonth?: string | null;
  policyNumber?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  coverage?: number | null;
  deductible?: number | null;
  insured?: string | null;
  agentName?: string | null;
  agentPhone?: string | null;
  notes?: string | null;
}

export interface ProposedReceipt {
  merchant: string;
  date: string;
  amount: number;
  currency?: string;
  transactionId?: number | null;
  matchConfidence?: number;
}

export interface ProposedTaxForm {
  year: number;
  form: "106" | "other";
  employer?: string | null;
  grossIncome?: number | null;
  taxableIncome?: number | null;
  taxWithheld?: number | null;
  nationalInsurance?: number | null;
  credits?: number | null;
}

export interface DocumentExtraction {
  kind: DocumentKind;
  confidence: number;
  evidence: DocumentEvidence[];
  fields: Record<string, string | number | boolean | null>;
  transactions?: ProposedTransaction[];
  pension?: PensionReport;
  insurancePolicy?: ProposedInsurancePolicy;
  receipt?: ProposedReceipt;
  taxForm?: ProposedTaxForm;
  warnings: string[];
  needsConsent: boolean;
  usedAI: boolean;
  manual: boolean;
}

export interface InboxDetail extends InboxDocument {
  extraction: DocumentExtraction | null;
  result: Record<string, unknown> | null;
}

export interface InboxApplyResult {
  documentId: number;
  kind: DocumentKind;
  created: Record<string, unknown>;
}
