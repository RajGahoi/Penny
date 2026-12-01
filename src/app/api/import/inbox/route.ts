import { handle } from "@/server/lib/api-error";
import { NextResponse } from "next/server";
import { readBoundedFormData } from "@/server/lib/import/request";
import { getWorkspaceIdFromRequest } from "@/server/lib/workspace-context";
import { createInbox, getInboxDetail } from "@/server/documents/repository";
import { classifyBytes } from "@/server/documents/classify";
import { processInboxDocument } from "@/server/documents/service";
import type { DocumentKind } from "@/lib/documents";

export const dynamic = "force-dynamic";

const MAX_BYTES = 10 * 1024 * 1024;
const KINDS: DocumentKind[] = [
  "statement",
  "pension_report",
  "insurance_policy",
  "receipt",
  "tax_form",
  "other",
];
const ACCEPTED =
  /^(application\/(pdf|json|vnd\.openxmlformats-officedocument\.spreadsheetml\.sheet|vnd\.ms-excel)|text\/(csv|plain))$|^image\//;

/**
 * POST /api/import/inbox — store a document, classify it and propose an extraction. The proposal is
 * read-only until the review screen (or Telegram) approves it; extraction failure is a state, not a
 * lost upload.
 */
export const POST = handle("import/inbox", async (request: Request) => {
  const workspaceId = getWorkspaceIdFromRequest(request);
  const form = await readBoundedFormData(request, MAX_BYTES + 1024 * 1024);
  const file = form.get("file");
  if (!(file instanceof Blob) || file.size === 0)
    return NextResponse.json({ error: "empty" }, { status: 400 });
  if (file.size > MAX_BYTES) return NextResponse.json({ error: "tooLarge" }, { status: 413 });
  const mime = file.type || "application/octet-stream";
  if (!ACCEPTED.test(mime)) return NextResponse.json({ error: "unsupported" }, { status: 415 });

  const name = file instanceof File ? file.name : "document";
  const bytes = new Uint8Array(await file.arrayBuffer());
  const requested = form?.get("kind");
  const kind =
    typeof requested === "string" && KINDS.includes(requested as DocumentKind)
      ? (requested as DocumentKind)
      : classifyBytes(name, mime, bytes);
  const consent = form?.get("consent") === "true";

  const created = createInbox(workspaceId, {
    originalName: name,
    mime,
    buffer: Buffer.from(bytes),
    kind,
  });
  if (created.duplicate) {
    return NextResponse.json(
      {
        ...created,
        detail: getInboxDetail(workspaceId, created.document.id),
        duplicate: true,
      },
      { status: 200 },
    );
  }

  await processInboxDocument(workspaceId, created.document.id, { consent });
  const detail = getInboxDetail(workspaceId, created.document.id);
  return NextResponse.json(
    { document: detail ?? created.document, detail, duplicate: false },
    { status: 201 },
  );
});
