"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { FileText, ShieldAlert, Trash2, Upload, Wand2, Check, X } from "lucide-react";
import { toast } from "sonner";
import { CardShell } from "@/components/home/card-shell";
import {
  deleteInboxDocument,
  getInbox,
  getInboxAccounts,
  getInboxDocument,
  updateInbox,
  uploadInbox,
} from "@/lib/api";
import { shekels } from "@/lib/money";
import type { DocumentKind } from "@/lib/documents";

const KINDS: DocumentKind[] = [
  "statement",
  "pension_report",
  "insurance_policy",
  "receipt",
  "tax_form",
  "other",
];

const size = (bytes: number) =>
  bytes >= 1024 * 1024
    ? `${(bytes / (1024 * 1024)).toFixed(1)} MB`
    : `${Math.max(1, Math.round(bytes / 1024))} KB`;

export function InboxView() {
  const t = useTranslations("inbox");
  const qc = useQueryClient();
  const inbox = useQuery({ queryKey: ["inbox"], queryFn: () => getInbox() });
  const [file, setFile] = useState<File | null>(null);
  const [kind, setKind] = useState<DocumentKind>("statement");
  const [consent, setConsent] = useState(false);
  const [selected, setSelected] = useState<number | null>(null);
  const upload = useMutation({
    mutationFn: () => {
      if (!file) throw new Error(t("chooseFirst"));
      return uploadInbox(file, kind, consent);
    },
    onSuccess: (result) => {
      toast.success(result.duplicate ? t("duplicate") : t("uploaded"));
      setFile(null);
      setSelected(result.document.id);
      void qc.invalidateQueries({ queryKey: ["inbox"] });
    },
    onError: (error: Error) => toast.error(error.message || t("failed")),
  });
  const remove = useMutation({
    mutationFn: (id: number) => deleteInboxDocument(id),
    onSuccess: (_, id) => {
      if (selected === id) setSelected(null);
      void qc.invalidateQueries({ queryKey: ["inbox"] });
    },
    onError: (error: Error) => toast.error(error.message || t("failed")),
  });

  return (
    <div className="grid gap-4 xl:grid-cols-3">
      <div className="space-y-4 xl:col-span-1">
        <CardShell label={t("upload")} className="h-auto">
          <div className="space-y-3">
            <label className="block space-y-1.5 text-sm font-medium">
              {t("choose")}
              <input
                type="file"
                accept=".pdf,.csv,.xlsx,.xls,.ofx,.qif,.json,image/*"
                onChange={(event) => setFile(event.target.files?.[0] ?? null)}
                className="block w-full text-sm text-muted-foreground file:me-3 file:rounded-lg file:border-0 file:bg-muted file:px-3 file:py-2 file:text-sm file:font-medium"
              />
            </label>
            <label className="block space-y-1.5 text-sm font-medium">
              {t("kind")}
              <select
                value={kind}
                onChange={(event) => setKind(event.target.value as DocumentKind)}
                className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
              >
                {KINDS.map((item) => (
                  <option key={item} value={item}>
                    {t(`kinds.${item}`)}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-start gap-2 rounded-xl border border-border p-3 text-caption text-muted-foreground">
              <input
                type="checkbox"
                checked={consent}
                onChange={(event) => setConsent(event.target.checked)}
                className="mt-0.5"
              />
              <span>
                <span className="block font-medium text-foreground">{t("consent")}</span>
                {t("consentHint")}
              </span>
            </label>
            <button
              type="button"
              disabled={!file || upload.isPending}
              onClick={() => upload.mutate()}
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
            >
              <Upload className="size-4" aria-hidden />
              {upload.isPending ? t("uploading") : t("upload")}
            </button>
            <p className="text-caption text-muted-foreground">{t("note")}</p>
          </div>
        </CardShell>

        <CardShell label={t("title")} className="h-auto">
          {inbox.isPending ? (
            <p className="text-sm text-muted-foreground">{t("loading")}</p>
          ) : inbox.data?.documents.length ? (
            <ul className="divide-y divide-border/60">
              {inbox.data.documents.map((doc) => (
                <li key={doc.id} className="flex items-center gap-2 py-2">
                  <button
                    type="button"
                    onClick={() => setSelected(doc.id)}
                    className={`flex min-w-0 flex-1 items-center gap-3 rounded-lg px-2 py-1.5 text-start hover:bg-accent ${
                      selected === doc.id ? "bg-accent" : ""
                    }`}
                  >
                    <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-muted text-muted-foreground">
                      <FileText className="size-4" aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{doc.originalName}</span>
                      <span className="block text-caption text-muted-foreground">
                        {t(`kinds.${doc.kind}`)} · {size(doc.size)} · {t(`status.${doc.status}`)}
                        {doc.usedAi ? ` · ${t("aiUsed")}` : ""}
                      </span>
                    </span>
                  </button>
                  <button
                    type="button"
                    aria-label={t("delete")}
                    className="grid size-9 place-items-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground disabled:opacity-50"
                    disabled={remove.isPending || doc.status === "approved"}
                    onClick={() => remove.mutate(doc.id)}
                  >
                    <Trash2 className="size-4" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">{t("empty")}</p>
          )}
        </CardShell>
      </div>

      <div className="xl:col-span-2">
        {selected ? (
          <ReviewPanel id={selected} />
        ) : (
          <CardShell label={t("review")} className="h-auto">
            <p className="text-sm text-muted-foreground">{t("selectHint")}</p>
          </CardShell>
        )}
      </div>
    </div>
  );
}

function ReviewPanel({ id }: { id: number }) {
  const t = useTranslations("inbox");
  const locale = useLocale();
  const qc = useQueryClient();
  const detailQuery = useQuery({
    queryKey: ["inbox", id],
    queryFn: () => getInboxDocument(id),
  });
  const accounts = useQuery({ queryKey: ["inbox-accounts"], queryFn: getInboxAccounts });
  const [accountId, setAccountId] = useState<number | null>(null);
  const detail = detailQuery.data;
  const extraction = detail?.extraction;
  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: ["inbox"] });
    void qc.invalidateQueries({ queryKey: ["suggestions"] });
    void qc.invalidateQueries({ queryKey: ["calendar"] });
  };
  const act = useMutation({
    mutationFn: (body: Parameters<typeof updateInbox>[1]) => updateInbox(id, body),
    onSuccess: (next) => {
      toast.success(
        next.status === "approved"
          ? t("approved")
          : next.status === "rejected"
            ? t("rejected")
            : t("extracted"),
      );
      void qc.invalidateQueries({ queryKey: ["inbox", id] });
      invalidate();
    },
    onError: (error: Error) => toast.error(error.message || t("failed")),
  });
  const accountsList = accounts.data?.accounts ?? [];
  const chosenAccount = accountId ?? (accountsList.length === 1 ? accountsList[0].id : null);

  if (detailQuery.isPending)
    return (
      <CardShell label={t("review")} className="h-auto">
        <p className="text-sm text-muted-foreground">{t("loading")}</p>
      </CardShell>
    );
  if (!detail)
    return (
      <CardShell label={t("review")} className="h-auto">
        <p className="text-sm text-muted-foreground">{t("notFound")}</p>
      </CardShell>
    );

  const amount = (value: number) => shekels(value, locale);
  const fields = Object.entries(extraction?.fields ?? {}).filter(([, value]) => value != null);

  return (
    <CardShell label={detail.originalName} className="h-auto">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2 text-caption text-muted-foreground">
          <span className="rounded-full bg-muted px-2.5 py-1">{t(`kinds.${detail.kind}`)}</span>
          <span className="rounded-full bg-muted px-2.5 py-1">{t(`status.${detail.status}`)}</span>
          {extraction && (
            <span className="rounded-full bg-primary/10 px-2.5 py-1 text-primary">
              {t("confidence", { pct: Math.round(extraction.confidence * 100) })}
            </span>
          )}
          {extraction?.usedAI && (
            <span className="rounded-full bg-muted px-2.5 py-1">{t("aiUsed")}</span>
          )}
          {detail.error && <span className="text-destructive">{detail.error}</span>}
        </div>

        {!extraction ? (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">{t("notExtracted")}</p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => act.mutate({ action: "extract", consent: true })}
                disabled={act.isPending}
                className="inline-flex min-h-11 items-center gap-2 rounded-full bg-primary px-4 text-sm font-medium text-primary-foreground disabled:opacity-60"
              >
                <Wand2 className="size-4" aria-hidden />
                {act.isPending ? t("working") : t("extract")}
              </button>
              <button
                type="button"
                onClick={() => act.mutate({ action: "reject" })}
                disabled={act.isPending}
                className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border px-4 text-sm font-medium disabled:opacity-60"
              >
                <X className="size-4" aria-hidden />
                {t("reject")}
              </button>
            </div>
          </div>
        ) : (
          <>
            {extraction.warnings.length > 0 && (
              <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-caption text-amber-900 dark:text-amber-200">
                <div className="flex items-center gap-2 font-medium">
                  <ShieldAlert className="size-4" aria-hidden />
                  {t("warnings")}
                </div>
                <ul className="mt-1 list-disc ps-5">
                  {extraction.warnings.map((warning) => (
                    <li key={warning}>
                      {t.has(`warning.${warning}`) ? t(`warning.${warning}`) : warning}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {fields.length > 0 && (
              <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm sm:grid-cols-3">
                {fields.map(([key, value]) => (
                  <div key={key}>
                    <dt className="text-caption text-muted-foreground">
                      {t.has(`field.${key}`) ? t(`field.${key}`) : key}
                    </dt>
                    <dd className="truncate tabular-nums">{String(value)}</dd>
                  </div>
                ))}
              </dl>
            )}

            {extraction.evidence.length > 0 && (
              <div className="rounded-xl bg-muted/40 p-3 text-caption text-muted-foreground">
                <p className="font-medium text-foreground">{t("evidence")}</p>
                <ul className="mt-1 space-y-1">
                  {extraction.evidence.slice(0, 3).map((item, index) => (
                    <li key={`${item.label}-${index}`}>
                      {item.label}
                      {item.quote ? `: ${item.quote}` : ""}
                      {item.page ? ` · ${t("page", { page: item.page })}` : ""}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {extraction.transactions?.length ? (
              <div className="space-y-2">
                <p className="text-sm font-medium">
                  {t("transactions", { count: extraction.transactions.length })}
                </p>
                <div className="max-h-64 overflow-auto rounded-xl border border-border">
                  <table className="w-full text-caption">
                    <thead className="bg-muted/60 text-muted-foreground">
                      <tr>
                        <th className="px-2 py-1.5 text-start">{t("date")}</th>
                        <th className="px-2 py-1.5 text-start">{t("description")}</th>
                        <th className="px-2 py-1.5 text-end">{t("amount")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {extraction.transactions.slice(0, 50).map((row, index) => (
                        <tr key={`${row.date}-${index}`} className="border-t border-border/60">
                          <td className="px-2 py-1.5 tabular-nums">{row.date}</td>
                          <td className="max-w-48 truncate px-2 py-1.5">{row.description}</td>
                          <td
                            className={`px-2 py-1.5 text-end tabular-nums ${
                              row.kind === "income" ? "text-emerald-600" : ""
                            }`}
                          >
                            {row.kind === "expense" ? "−" : "+"}
                            {amount(row.amount)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {accountsList.length > 0 && (
                  <label className="block space-y-1.5 text-sm font-medium">
                    {t("account")}
                    <select
                      value={chosenAccount ?? ""}
                      onChange={(event) => setAccountId(Number(event.target.value) || null)}
                      className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
                    >
                      <option value="">{t("chooseAccount")}</option>
                      {accountsList.map((account) => (
                        <option key={account.id} value={account.id}>
                          {account.label}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>
            ) : null}

            {extraction.pension && (
              <div className="space-y-2 text-sm">
                <p className="font-medium">
                  {t("products", { count: extraction.pension.products.length })} ·{" "}
                  {amount(extraction.pension.totalSavings)}
                </p>
                <ul className="list-disc space-y-0.5 ps-5 text-muted-foreground">
                  {extraction.pension.products.slice(0, 10).map((product) => (
                    <li key={`${product.provider}-${product.policyNumber}`}>
                      {product.name} · {product.provider} · {amount(product.balance)}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {extraction.insurancePolicy && (
              <div className="text-sm">
                <p className="font-medium">{extraction.insurancePolicy.name}</p>
                <p className="text-muted-foreground">
                  {t("premium")}: {amount(extraction.insurancePolicy.monthlyPremium)}
                  {extraction.insurancePolicy.policyNumber
                    ? ` · ${extraction.insurancePolicy.policyNumber}`
                    : ""}
                </p>
              </div>
            )}

            {extraction.receipt && (
              <div className="text-sm">
                <p className="font-medium">{extraction.receipt.merchant}</p>
                <p className="text-muted-foreground">
                  {extraction.receipt.date} · {amount(extraction.receipt.amount)}
                </p>
                {extraction.receipt.transactionId != null && (
                  <p className="text-caption text-primary">
                    {t("matchedTransaction", {
                      confidence: Math.round((extraction.receipt.matchConfidence ?? 0) * 100),
                    })}
                  </p>
                )}
              </div>
            )}

            {extraction.taxForm && (
              <div className="text-sm text-muted-foreground">
                {t("taxForm", {
                  year: extraction.taxForm.year,
                  form: extraction.taxForm.form,
                })}
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              {detail.status !== "approved" && (
                <button
                  type="button"
                  onClick={() =>
                    act.mutate({
                      action: "approve",
                      edits: chosenAccount != null ? { accountId: chosenAccount } : undefined,
                    })
                  }
                  disabled={act.isPending}
                  className="inline-flex min-h-11 items-center gap-2 rounded-full bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
                >
                  <Check className="size-4" aria-hidden />
                  {act.isPending ? t("working") : t("approve")}
                </button>
              )}
              <button
                type="button"
                onClick={() => act.mutate({ action: "extract", consent: true })}
                disabled={act.isPending}
                className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border px-4 text-sm font-medium hover:bg-accent disabled:opacity-60"
              >
                <Wand2 className="size-4" aria-hidden />
                {t("extractWithAI")}
              </button>
              {detail.status !== "approved" && detail.status !== "rejected" && (
                <button
                  type="button"
                  onClick={() => act.mutate({ action: "reject" })}
                  disabled={act.isPending}
                  className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border px-4 text-sm font-medium hover:bg-accent disabled:opacity-60"
                >
                  <X className="size-4" aria-hidden />
                  {t("reject")}
                </button>
              )}
            </div>

            {detail.result && (
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3 text-caption">
                <p className="font-medium">{t("applied")}</p>
                <pre className="mt-1 overflow-auto whitespace-pre-wrap text-muted-foreground">
                  {JSON.stringify(detail.result, null, 2)}
                </pre>
                {(detail.result.batchId != null || detail.result.receiptId != null) && (
                  <button
                    type="button"
                    onClick={() => act.mutate({ action: "undo" })}
                    disabled={act.isPending}
                    className="mt-2 inline-flex min-h-9 items-center rounded-full border border-border px-3 text-sm font-medium hover:bg-accent disabled:opacity-60"
                  >
                    {t("undo")}
                  </button>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </CardShell>
  );
}
