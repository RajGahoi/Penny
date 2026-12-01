import "server-only";

import type { DocumentExtraction, InboxDocument } from "@/lib/documents";
import { logError } from "@/server/lib/log";
import { getInboxDetail, markInboxFailed, readInboxFile, saveExtraction } from "./repository";
import { extractDocument } from "./extract";
import { matchReceipt } from "./match";

export interface ProcessOptions {
  consent?: boolean;
  /** Re-run with a different kind, e.g. the user corrected the classifier. */
  force?: boolean;
}

export interface ProcessResult {
  document: InboxDocument;
  extraction: DocumentExtraction | null;
  duplicateOf?: number;
}

/** Extraction runs after the file is stored, so a slow model never loses the upload. */
export async function processInboxDocument(
  workspaceId: number,
  id: number,
  options: ProcessOptions = {},
): Promise<ProcessResult | null> {
  const detail = getInboxDetail(workspaceId, id);
  if (!detail) return null;
  if (detail.status === "approved" && !options.force) {
    return { document: detail, extraction: detail.extraction };
  }
  const file = readInboxFile(workspaceId, detail);
  if (!file) {
    markInboxFailed(workspaceId, id, "file_missing");
    return { document: { ...detail, status: "failed", error: "file_missing" }, extraction: null };
  }

  saveExtraction(workspaceId, id, { status: "extracting", consent: options.consent });
  try {
    const extraction = await extractDocument({
      kind: detail.kind,
      name: detail.originalName,
      mime: detail.mime,
      bytes: file,
      consent: options.consent ?? detail.consent ?? false,
    });

    if (extraction.kind === "receipt" && extraction.receipt && !extraction.receipt.transactionId) {
      const match = matchReceipt(workspaceId, extraction.receipt);
      if (match) {
        extraction.receipt.transactionId = match.transactionId;
        extraction.receipt.matchConfidence = match.score;
        extraction.warnings.push("receipt_match_proposed");
      }
    }

    saveExtraction(workspaceId, id, {
      status: "needs_review",
      kind: extraction.kind,
      confidence: extraction.confidence,
      extraction,
      error: null,
      usedAi: extraction.usedAI,
    });
    const updated = getInboxDetail(workspaceId, id);
    return updated ? { document: updated, extraction } : null;
  } catch (error) {
    logError("documents/extract", error);
    markInboxFailed(workspaceId, id, "extraction_failed");
    const updated = getInboxDetail(workspaceId, id);
    return updated ? { document: updated, extraction: null } : null;
  }
}
