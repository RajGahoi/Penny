"use client";

import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { FileUp, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ApiError, importWiseStatement } from "@/lib/api";

const KNOWN_CODES: Record<string, string> = {
  "not-wise": "wiseImportNotWise",
  "no-rows": "wiseImportNoRows",
  "sync-running": "wiseImportBusy",
};

/** Imports a Wise statement file into a Wise connection (the API no longer serves statements). */
export function WiseStatementImport({ credentialId }: { credentialId: number }) {
  const t = useTranslations("settings.bankDetail");
  const queryClient = useQueryClient();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setResult(null);
    try {
      const res = await importWiseStatement(credentialId, file);
      setResult({
        ok: true,
        text: t("wiseImportDone", {
          added: res.added,
          duplicates: res.duplicates,
          skipped: res.skipped,
        }),
      });
      for (const key of ["integrations", "transactions", "home", "assets"])
        void queryClient.invalidateQueries({ queryKey: [key] });
    } catch (err) {
      const code = err instanceof ApiError ? KNOWN_CODES[err.message] : undefined;
      setResult({
        ok: false,
        text: code
          ? t(code)
          : err instanceof Error && err.message
            ? err.message
            : t("wiseImportFailed"),
      });
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  };

  return (
    <div>
      <div className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">
        {t("wiseImportTitle")}
      </div>
      <div className="mt-2 space-y-3 rounded-xl border border-border bg-muted/30 px-4 py-3 text-sm">
        <p className="text-xs text-muted-foreground">{t("wiseImportHint")}</p>
        <input
          ref={input}
          type="file"
          accept=".csv,.xlsx,text/csv"
          className="hidden"
          onChange={(e) => void onFile(e.target.files?.[0])}
        />
        <Button variant="outline" size="sm" disabled={busy} onClick={() => input.current?.click()}>
          {busy ? (
            <Loader2 className="size-4 animate-spin" aria-hidden />
          ) : (
            <FileUp className="size-4" aria-hidden />
          )}
          {busy ? t("wiseImporting") : t("wiseImportButton")}
        </Button>
        {result && (
          <p
            role="status"
            className={result.ok ? "text-emerald-700 dark:text-emerald-400" : "text-destructive"}
          >
            {result.text}
          </p>
        )}
      </div>
    </div>
  );
}
