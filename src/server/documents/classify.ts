import "server-only";

import { classifyDocument } from "@/lib/document-kind";
import type { DocumentKind } from "@/lib/documents";
import { sniffFileKind } from "@/lib/csv";
import { sniffImageType } from "@/lib/text-import";

/**
 * A kind guess from the bytes first and the name second. The user can always override it, and
 * nothing here reads a document's content into the database.
 */
export function classifyBytes(name: string, mime: string, bytes: Uint8Array): DocumentKind {
  const byName = classifyDocument(name, mime);
  if (sniffImageType(bytes) || mime.startsWith("image/")) return "receipt";

  const kind = sniffFileKind(bytes);
  if (kind === "pdf") {
    if (byName === "statement" || byName === "other") {
      const lower = name.toLowerCase();
      if (/pension|×’×ž×œ|×¤×¡×™×”|×”×©×ª×œ×ž×•×ª/.test(lower)) return "pension_report";
      if (/policy|×¤×•×œ×™×¡×”|×‘×™×˜×•×—/.test(lower)) return "insurance_policy";
      if (/106|tax|×ž×¡|×˜×•×¤×¡/.test(lower)) return "tax_form";
      if (/receipt|×§×‘×œ×”|×—×©×‘×•× ×™×ª/.test(lower)) return "receipt";
    }
    return byName === "other" ? "statement" : byName;
  }
  if (kind === "text" || kind === "xlsx" || kind === "xls") {
    if (byName !== "other") return byName;
    return "statement";
  }
  return byName;
}
