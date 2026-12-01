import { handle } from "@/server/lib/api-error";
import { NextResponse } from "next/server";
import { getWorkspaceIdFromRequest } from "@/server/lib/workspace-context";
import {
  deleteInbox,
  getInboxDetail,
  markInboxRejected,
  setInboxKind,
} from "@/server/documents/repository";
import { processInboxDocument } from "@/server/documents/service";
import { approveInbox, undoInbox, type ApproveEdits } from "@/server/documents/apply";
import type { DocumentKind } from "@/lib/documents";

export const dynamic = "force-dynamic";

const KINDS: DocumentKind[] = [
  "statement",
  "pension_report",
  "insurance_policy",
  "receipt",
  "tax_form",
  "other",
];

const idOf = async (params: Promise<{ id: string }>) => {
  const { id } = await params;
  const docId = Number(id);
  return Number.isInteger(docId) && docId > 0 ? docId : null;
};

/** GET /api/inbox/[id] — the proposal, its extraction and what approval created. */
export const GET = handle(
  "inbox/[id]",
  async (request: Request, { params }: { params: Promise<{ id: string }> }) => {
    const workspaceId = getWorkspaceIdFromRequest(request);
    const docId = await idOf(params);
    if (!docId) return NextResponse.json({ error: "bad id" }, { status: 400 });
    const detail = getInboxDetail(workspaceId, docId);
    return detail
      ? NextResponse.json(detail)
      : NextResponse.json({ error: "not found" }, { status: 404 });
  },
);

interface PatchBody {
  action?: unknown;
  consent?: unknown;
  kind?: unknown;
  edits?: ApproveEdits;
}

/** PATCH /api/inbox/[id] — extract, approve, reject or correct the kind; approve is idempotent. */
export const PATCH = handle(
  "inbox/[id]",
  async (request: Request, { params }: { params: Promise<{ id: string }> }) => {
    const workspaceId = getWorkspaceIdFromRequest(request);
    const docId = await idOf(params);
    if (!docId) return NextResponse.json({ error: "bad id" }, { status: 400 });
    const parsed = await request.json().catch(() => null);
    const body = (parsed && typeof parsed === "object" ? parsed : {}) as PatchBody;
    const action = body.action;
    if (
      action !== "extract" &&
      action !== "approve" &&
      action !== "reject" &&
      action !== "undo" &&
      action !== "kind"
    )
      return NextResponse.json({ error: "invalid action" }, { status: 400 });

    if (action === "kind") {
      if (!KINDS.includes(body.kind as DocumentKind))
        return NextResponse.json({ error: "invalid kind" }, { status: 400 });
      setInboxKind(workspaceId, docId, body.kind as DocumentKind);
      await processInboxDocument(workspaceId, docId, {
        consent: body.consent === true,
        force: true,
      });
    } else if (action === "extract") {
      await processInboxDocument(workspaceId, docId, {
        consent: body.consent === true,
        force: true,
      });
    } else if (action === "approve") {
      approveInbox(workspaceId, docId, body.edits ?? {});
    } else if (action === "undo") {
      undoInbox(workspaceId, docId);
    } else {
      markInboxRejected(workspaceId, docId);
    }

    const detail = getInboxDetail(workspaceId, docId);
    return detail
      ? NextResponse.json(detail)
      : NextResponse.json({ error: "not found" }, { status: 404 });
  },
);

/** DELETE /api/inbox/[id] — remove a pending/rejected proposal and its local file. */
export const DELETE = handle(
  "inbox/[id]",
  async (request: Request, { params }: { params: Promise<{ id: string }> }) => {
    const workspaceId = getWorkspaceIdFromRequest(request);
    const docId = await idOf(params);
    if (!docId) return NextResponse.json({ error: "bad id" }, { status: 400 });
    return deleteInbox(workspaceId, docId)
      ? NextResponse.json({ success: true })
      : NextResponse.json({ error: "not found or approved" }, { status: 404 });
  },
);
