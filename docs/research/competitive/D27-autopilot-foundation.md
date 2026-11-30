# D27 — Autopilot

> **Date:** 2026-11-30. **Status:** implemented for v0.8.0.

## What landed

- **Migrations** `092_document_inbox.sql`, `093_calendar_reminders.sql`,
  `094_decision_log.sql`, `095_document_inbox_ai.sql`.
- **Document Inbox:** upload/list/delete, SHA-256 dedupe, classification from bytes/name/MIME,
  deterministic CSV/XLSX statement parsing, local PDF text, pension JSON/CSV, and AI extraction
  only with per-file consent. The review screen shows confidence, evidence, warnings and the
  proposed rows/products/policies/receipt/tax fields. Approval applies through one shared,
  idempotent service; rejection writes nothing.
- **Adapters:** statement → the existing import pipeline; pension → `importPensionReport`;
  insurance → policy + document; receipt → match proposal and receipt attachment; tax → checked
  fields in the inbox result, never a filing.
- **Calendar:** derived bills, planned purchases, insurance renewals and end dates, goals,
  tax/VAT deadlines, plus custom reminders; `/api/calendar` supports add and delete.
- **Today:** `/today` is an opt-in landing surface (`PENNY_AUTOPILOT=1`), with the next action,
  inbox, 30-day agenda, coverage and business tasks; `/` keeps the existing dashboard and `/focus`
  remains the calm view.
- **Coach:** `src/server/coach/digest.ts` is shared by Today, Telegram and tests. Decisions are
  recorded in `decision_log`; the daily action and weekly review respect user times, quiet
  hours and stored sent dates.
- **Business:** profile in `workspace_settings`, VAT math with inclusive/exclusive handling,
  deadlines from the year pack, reserve, and `/api/business/export?format=accountant`.
- **Telegram:** file intake with delete-from-chat, review buttons, `/today`, `/inbox`,
  `/agenda`, `/coverage`, insight done/snooze/dismiss, `/ask`, `/find`, business commands and
  the daily/weekly digest. Owner chat, app lock, rate limits and HTML escaping are enforced.
- **Tax packs:** `src/lib/tax-packs/2026.json` with sources and checked date, loaded by
  `src/server/tax/packs.ts`.
- Export, portable backup, restore and wipe include the new tables and `data/inbox`.

## Verification

`npm run typecheck`, `npm run lint`, `npm run format:check`, `npm run knip`,
`npm run check:openapi` and the full `npm test` suite (3,187 tests) pass.
