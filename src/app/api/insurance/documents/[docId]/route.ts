import { handle } from "@/server/lib/api-error";
import fs from "node:fs";
import { NextResponse } from "next/server";
import {
  deleteInsuranceDocument,
  getInsuranceDocument,
  insuranceDocumentFile,
  setInsuranceDocumentClaimStatus,
  setInsuranceDocumentKind,
} from "@/server/db/queries/insurance";
import { parseClaimStatus, parseDocumentKind } from "@/server/lib/insurance-input";
import { getWorkspaceIdFromRequest } from "@/server/lib/workspace-context";

export const dynamic = "force-dynamic";

/** Streams the stored file inline. The path comes from the row, never from the request. */
export const GET = handle(
  "insurance/documents/[docId]",
  async (request: Request, { params }: { params: Promise<{ docId: string }> }) => {
    const workspaceId = getWorkspaceIdFromRequest(request);
    const { docId } = await params;
    const doc = getInsuranceDocument(workspaceId, Number(docId));
    if (!doc) return NextResponse.json({ error: "not found" }, { status: 404 });
    const file = insuranceDocumentFile(workspaceId, doc);
    if (!file) return NextResponse.json({ error: "file is missing" }, { status: 404 });
    return new NextResponse(new Uint8Array(fs.readFileSync(file)), {
      headers: {
        "content-type": doc.mime,
        "content-disposition": `inline; filename*=UTF-8''${encodeURIComponent(doc.originalName)}`,
        "cache-control": "private, no-store",
      },
    });
  },
);

/** Body: { kind } and/or { claimStatus } — kind is policy | appendix | renewal | claim | other. */
export const PATCH = handle(
  "insurance/documents/[docId]",
  async (request: Request, { params }: { params: Promise<{ docId: string }> }) => {
    const workspaceId = getWorkspaceIdFromRequest(request);
    const { docId } = await params;
    const body = (await request.json().catch(() => null)) as {
      kind?: unknown;
      claimStatus?: unknown;
    } | null;
    if (!body || (body.kind === undefined && body.claimStatus === undefined)) {
      return NextResponse.json({ error: "kind or claimStatus is required" }, { status: 400 });
    }
    if (body.claimStatus !== undefined) {
      const status = parseClaimStatus(body.claimStatus);
      if (!status) return NextResponse.json({ error: "bad claim status" }, { status: 400 });
      if (!setInsuranceDocumentClaimStatus(workspaceId, Number(docId), status))
        return NextResponse.json({ error: "not found" }, { status: 404 });
    }
    if (body.kind !== undefined) {
      const kind = parseDocumentKind(body.kind);
      if (!kind) return NextResponse.json({ error: "bad kind" }, { status: 400 });
      if (!setInsuranceDocumentKind(workspaceId, Number(docId), kind))
        return NextResponse.json({ error: "not found" }, { status: 404 });
    }
    return NextResponse.json({ success: true });
  },
);

export const DELETE = handle(
  "insurance/documents/[docId]",
  async (request: Request, { params }: { params: Promise<{ docId: string }> }) => {
    const workspaceId = getWorkspaceIdFromRequest(request);
    const { docId } = await params;
    return deleteInsuranceDocument(workspaceId, Number(docId))
      ? NextResponse.json({ success: true })
      : NextResponse.json({ error: "not found" }, { status: 404 });
  },
);
