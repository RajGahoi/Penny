import type { DocumentKind } from "./documents";

/** A first guess from the name and MIME; the upload form always lets the user override it. */
export function classifyDocument(name: string, mime: string): DocumentKind {
  const lower = name.toLowerCase();
  if (mime.startsWith("image/")) return "receipt";
  if (lower.endsWith(".json")) return "pension_report";
  if (/pension|גמל|השתלמות|פנסיה/.test(lower)) return "pension_report";
  if (/policy|פוליסה|ביטוח/.test(lower)) return "insurance_policy";
  if (/106|tax|מס/.test(lower)) return "tax_form";
  if (/\.(csv|xlsx?|ofx|qif)$/.test(lower)) return "statement";
  if (mime === "application/pdf") return "statement";
  return "other";
}
