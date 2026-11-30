import "server-only";

import type { Context } from "grammy";
import { getBotConfig } from "./config";
import {
  createInbox,
  getInboxDetail,
  markInboxRejected,
  type CreateInboxResult,
} from "../documents/repository";
import { processInboxDocument } from "../documents/service";
import { classifyBytes } from "../documents/classify";
import { approveInbox } from "../documents/apply";
import { getRemoteAccess } from "../remote-access/config";
import {
  botDate,
  botLocale,
  esc,
  HIDDEN,
  KIND_LABEL,
  STATUS_LABEL,
  txt,
  type BotMarkup,
} from "./format";
import type { InboxDetail, InboxDocument } from "@/lib/documents";

const MAX_BYTES = 10 * 1024 * 1024;
const PREFIX = "d1";

const publicBase = (): string | null => {
  const configured = process.env.PENNY_PUBLIC_URL?.replace(/\/$/, "");
  if (configured) return configured;
  const host = getRemoteAccess().host;
  return host ? `https://${host.replace(/\/$/, "")}` : null;
};

const appLink = (path: string, locale: "he" | "en"): string => {
  const base = publicBase();
  if (base)
    return `<a href="${esc(base + path)}">${txt(locale, "פתח באפליקציה", "Open in app")}</a>`;
  return txt(
    locale,
    `פתחו באפליקציה: ${esc(path)} (או <code>npm run dev</code> ואז http://127.0.0.1:3000${esc(path)})`,
    `Open the app at ${esc(path)} (or run <code>npm run dev</code>, then http://127.0.0.1:3000${esc(path)})`,
  );
};

export function inboxMarkup(detail: InboxDetail, locale: "he" | "en"): BotMarkup {
  const rows: { text: string; callback_data: string }[][] = [];
  if (detail.status !== "approved" && detail.status !== "rejected") {
    rows.push([
      { text: txt(locale, "✅ אישור", "✅ Approve"), callback_data: `${PREFIX}:a:${detail.id}` },
      { text: txt(locale, "❌ דחייה", "❌ Reject"), callback_data: `${PREFIX}:r:${detail.id}` },
    ]);
  }
  if (detail.extraction?.needsConsent || detail.extraction?.manual) {
    rows.push([
      {
        text: txt(locale, "✨ חילוץ עם AI", "✨ Extract with AI"),
        callback_data: `${PREFIX}:x:${detail.id}`,
      },
    ]);
  }
  rows.push([
    {
      text: txt(locale, "📝 עריכה באפליקציה", "📝 Edit in app"),
      callback_data: `${PREFIX}:e:${detail.id}`,
    },
  ]);
  return { inline_keyboard: rows };
}

export function inboxCard(detail: InboxDetail, hide: boolean): string {
  const locale = botLocale();
  const kind = KIND_LABEL[detail.kind]?.[locale] ?? detail.kind;
  const status = STATUS_LABEL[detail.status]?.[locale] ?? detail.status;
  const lines = [
    `<b>${esc(detail.originalName)}</b>`,
    `${esc(kind)} · ${esc(status)}${
      detail.extraction ? ` · ${Math.round(detail.extraction.confidence * 100)}%` : ""
    }`,
  ];
  const extraction = detail.extraction;
  if (extraction) {
    const fields = Object.entries(extraction.fields)
      .filter(([, value]) => value != null)
      .slice(0, 6)
      .map(([key, value]) => `${esc(key)}: ${esc(String(value))}`);
    if (fields.length) lines.push(fields.join(" · "));
    if (extraction.transactions?.length) {
      const total = extraction.transactions.reduce(
        (sum, row) => sum + (row.kind === "expense" ? row.amount : -row.amount),
        0,
      );
      lines.push(
        txt(
          locale,
          `${extraction.transactions.length} תנועות · נטו ${hide ? HIDDEN : `₪${Math.round(total).toLocaleString("he-IL")}`}`,
          `${extraction.transactions.length} transactions · net ${hide ? HIDDEN : `₪${Math.round(total).toLocaleString("en-US")}`}`,
        ),
      );
    }
    if (extraction.receipt) {
      lines.push(
        `${esc(extraction.receipt.merchant)} · ${botDate(extraction.receipt.date, locale)} · ${
          hide
            ? HIDDEN
            : `₪${Math.round(extraction.receipt.amount).toLocaleString(locale === "he" ? "he-IL" : "en-US")}`
        }`,
      );
      if (extraction.receipt.transactionId != null)
        lines.push(txt(locale, "הוצעה התאמה לתנועה קיימת", "A matching expense was proposed"));
    }
    if (extraction.pension)
      lines.push(
        txt(
          locale,
          `${extraction.pension.products.length} מוצרים · סה״כ ${hide ? HIDDEN : `₪${Math.round(extraction.pension.totalSavings).toLocaleString("he-IL")}`}`,
          `${extraction.pension.products.length} products · total ${hide ? HIDDEN : `₪${Math.round(extraction.pension.totalSavings).toLocaleString("en-US")}`}`,
        ),
      );
    if (extraction.insurancePolicy)
      lines.push(
        `${esc(extraction.insurancePolicy.name)} · ${txt(locale, "פרמיה", "premium")} ${
          hide
            ? HIDDEN
            : `₪${Math.round(extraction.insurancePolicy.monthlyPremium).toLocaleString(locale === "he" ? "he-IL" : "en-US")}`
        }`,
      );
    if (extraction.taxForm)
      lines.push(
        txt(
          locale,
          `טופס ${extraction.taxForm.form} · ${extraction.taxForm.year}`,
          `Form ${extraction.taxForm.form} · ${extraction.taxForm.year}`,
        ),
      );
    if (extraction.warnings.length)
      lines.push(
        `⚠️ ${extraction.warnings
          .slice(0, 2)
          .map((warning) => esc(warning.replaceAll("_", " ")))
          .join(" · ")}`,
      );
    if (extraction.evidence[0])
      lines.push(
        `<i>${esc(extraction.evidence[0].label)}${extraction.evidence[0].quote ? `: ${esc(extraction.evidence[0].quote.slice(0, 100))}` : ""}</i>`,
      );
  } else {
    lines.push(
      txt(locale, "אין חילוץ עדיין. אפשר לנסות עם AI.", "No extraction yet. You can try AI."),
    );
  }
  if (detail.result) lines.push(`<b>${txt(locale, "אושר", "Approved")}</b>`);
  return lines.join("\n");
}

/** Downloads to data/inbox, extracts, then removes the Telegram copy. Never treats the chat as storage. */
export async function intakeTelegramFile(
  ctx: Context,
  workspaceId: number,
): Promise<{ text: string; markup?: BotMarkup } | null> {
  const locale = botLocale();
  const message = ctx.message;
  if (!message) return null;
  const document = message.document;
  const photo = message.photo?.at(-1);
  const fileId = document?.file_id ?? photo?.file_id;
  if (!fileId) return null;
  const size = document?.file_size ?? photo?.file_size ?? 0;
  if (size > MAX_BYTES)
    return { text: txt(locale, "הקובץ גדול מדי (מעל 10MB).", "The file is larger than 10MB.") };

  const { token } = getBotConfig();
  if (!token) return null;
  let bytes: Buffer;
  try {
    const file = await ctx.api.getFile(fileId);
    if (!file.file_path) throw new Error("no file path");
    const res = await fetch(`https://api.telegram.org/file/bot${token}/${file.file_path}`);
    if (!res.ok) throw new Error(`download ${res.status}`);
    bytes = Buffer.from(await res.arrayBuffer());
  } catch {
    return { text: txt(locale, "לא הצלחנו להוריד את הקובץ.", "Could not download the file.") };
  }
  if (!bytes.length || bytes.length > MAX_BYTES)
    return { text: txt(locale, "הקובץ ריק או גדול מדי.", "The file is empty or too large.") };

  const name = document?.file_name ?? (photo ? `photo-${message.message_id}.jpg` : "document");
  const mime = document?.mime_type ?? (photo ? "image/jpeg" : "application/octet-stream");
  if (!/^(application\/(pdf|json)|text\/(csv|plain)|image\/)/.test(mime))
    return { text: txt(locale, "סוג הקובץ לא נתמך.", "This file type is not supported.") };

  const kind = classifyBytes(name, mime, bytes);
  const created: CreateInboxResult = createInbox(workspaceId, {
    originalName: name,
    mime,
    buffer: bytes,
    kind,
  });

  // The file is local now; the copy in the chat is a liability.
  let deleted = true;
  try {
    await ctx.deleteMessage();
  } catch {
    deleted = false;
  }
  const warning = deleted
    ? txt(
        locale,
        "הקובץ הוסר מהצ׳אט ונשמר מקומית.",
        "The file was removed from the chat and stored locally.",
      )
    : txt(
        locale,
        "לא הצלחנו למחוק את הקובץ מהצ׳אט. מחקו אותו ידנית; טלגרם אינה אחסון.",
        "Could not delete the file from the chat. Delete it yourself; Telegram is not storage.",
      );

  if (created.duplicate) {
    const detail = getInboxDetail(workspaceId, created.document.id);
    return {
      text: `${txt(locale, "המסמך הזה כבר התקבל.", "This document was already received.")}\n${warning}${
        detail ? `\n\n${inboxCard(detail, false)}` : ""
      }`,
      markup: detail ? inboxMarkup(detail, locale) : undefined,
    };
  }

  await processInboxDocument(workspaceId, created.document.id);
  const detail = getInboxDetail(workspaceId, created.document.id);
  if (!detail) return { text: warning };
  return {
    text: `${warning}\n\n${inboxCard(detail, false)}`,
    markup: inboxMarkup(detail, locale),
  };
}

export interface InboxCallbackResult {
  text: string;
  markup?: BotMarkup;
  alert?: string;
}

/** Versioned callback data; an old or unknown button gets a calm expiry answer instead of an action. */
export async function inboxCallback(
  workspaceId: number,
  data: string,
): Promise<InboxCallbackResult | null> {
  const locale = botLocale();
  const [prefix, action, rawId] = data.split(":");
  if (prefix !== PREFIX) return null;
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0)
    return { text: txt(locale, "פג תוקף. פתחו את היום.", "Expired. Open Today.") };
  const detail = getInboxDetail(workspaceId, id);
  if (!detail) return { text: txt(locale, "המסמך לא נמצא.", "The document was not found.") };

  if (action === "e")
    return {
      text: `${inboxCard(detail, false)}\n\n${appLink(`/inbox?id=${id}`, locale)}`,
      markup: inboxMarkup(detail, locale),
    };
  if (action === "r") {
    markInboxRejected(workspaceId, id);
    return { text: txt(locale, "המסמך נדחה. לא נכתבו נתונים.", "Rejected. Nothing was written.") };
  }
  if (action === "x") {
    await processInboxDocument(workspaceId, id, { consent: true, force: true });
    const next = getInboxDetail(workspaceId, id);
    return next
      ? { text: inboxCard(next, false), markup: inboxMarkup(next, locale) }
      : { text: txt(locale, "המסמך לא נמצא.", "The document was not found.") };
  }
  if (action === "a") {
    try {
      approveInbox(workspaceId, id);
      const next = getInboxDetail(workspaceId, id);
      return {
        text: `${txt(locale, "אושר ונכתב.", "Approved and written.")}${
          next ? `\n\n${inboxCard(next, false)}` : ""
        }`,
        markup: next ? inboxMarkup(next, locale) : undefined,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : "error";
      return {
        text: `${txt(locale, "לא ניתן לאשר כאן.", "Could not approve here.")}\n${esc(message)}\n\n${appLink(`/inbox?id=${id}`, locale)}`,
        markup: inboxMarkup(detail, locale),
      };
    }
  }
  return { text: txt(locale, "פג תוקף. פתחו את היום.", "Expired. Open Today.") };
}

export function inboxListText(_workspaceId: number, documents: InboxDocument[]): string {
  const locale = botLocale();
  if (!documents.length) return txt(locale, "אין מסמכים ממתינים.", "No documents waiting.");
  return [
    `<b>${txt(locale, "מסמכים ממתינים", "Documents waiting")}: ${documents.length}</b>`,
    ...documents
      .slice(0, 8)
      .map(
        (doc) =>
          `• ${esc(doc.originalName)} · ${esc(KIND_LABEL[doc.kind]?.[locale] ?? doc.kind)} · ${doc.confidence != null ? `${Math.round(doc.confidence * 100)}%` : "—"}`,
      ),
  ].join("\n");
}
