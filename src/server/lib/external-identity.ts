import "server-only";

import type { Account } from "@/lib/types";
import { getDb } from "../db";
import { createAccountResult, getAccountByNumber } from "../db/queries/accounts";

/**
 * An aggregator (Financy, Wise, Plaid, …) identifies an account with its own id, not with the
 * account number the bank prints. `external_account_links` maps that id to one local account, so a
 * repeat sync updates the same rows instead of creating a twin. `accounts.number` keeps the human
 * identifier (last4 or an alias); the link, not the number, is the idempotency key.
 */
export interface ExternalAccountLink {
  id: number;
  workspaceId: number;
  accountId: number;
  source: string;
  connectionId: string | null;
  externalAccountId: string;
  institution: string | null;
  currency: string | null;
  lastSeenAt: string | null;
  createdAt: string;
}

export interface LinkExternalAccountInput {
  workspaceId: number;
  source: string;
  externalAccountId: string;
  connectionId?: string | null;
  institution?: string | null;
  currency?: string | null;
  /** Last four digits or a provider label; never the full number. */
  maskedNumber?: string | null;
  label?: string | null;
  kind?: "bank" | "card" | "other";
}

export interface LinkedExternalAccount {
  account: Account;
  link: ExternalAccountLink;
}

const LINK_COLUMNS = `id, workspace_id AS workspaceId, account_id AS accountId, source,
  connection_id AS connectionId, external_account_id AS externalAccountId, institution,
  currency, last_seen_at AS lastSeenAt, created_at AS createdAt`;

export function findExternalAccountLink(
  workspaceId: number,
  source: string,
  externalAccountId: string,
): ExternalAccountLink | null {
  return (
    (getDb()
      .prepare(
        `SELECT ${LINK_COLUMNS} FROM external_account_links
         WHERE workspace_id = ? AND source = ? AND external_account_id = ?`,
      )
      .get(workspaceId, source, externalAccountId) as ExternalAccountLink | undefined) ?? null
  );
}

function touchLink(
  link: ExternalAccountLink,
  input: LinkExternalAccountInput,
): ExternalAccountLink {
  getDb()
    .prepare(
      `UPDATE external_account_links
       SET connection_id = COALESCE(?, connection_id),
           institution = COALESCE(?, institution),
           currency = COALESCE(?, currency),
           last_seen_at = datetime('now')
       WHERE id = ?`,
    )
    .run(
      input.connectionId ?? null,
      input.institution ?? null,
      input.currency?.toUpperCase() ?? null,
      link.id,
    );
  return {
    ...link,
    connectionId: input.connectionId ?? link.connectionId,
    institution: input.institution ?? link.institution,
    currency: input.currency?.toUpperCase() ?? link.currency,
  };
}

/**
 * Resolve an external account to one local account, creating the link (and the account on first
 * sight). Order: existing link, then the masked number within this source/currency, then a new
 * account. A changed currency updates the link and leaves the account alone.
 */
export function linkExternalAccount(input: LinkExternalAccountInput): LinkedExternalAccount {
  const source = input.source.trim();
  const externalAccountId = input.externalAccountId.trim();
  if (!source || !externalAccountId) throw new Error("external account id and source are required");

  const existing = findExternalAccountLink(input.workspaceId, source, externalAccountId);
  if (existing) {
    const account = getAccountById(input.workspaceId, existing.accountId);
    if (!account) {
      // The account was deleted while its link stayed (deleting a connection does not delete data).
      // Point the link at a fresh account instead of crashing the sync.
      return createAndLink(input);
    }
    const updated = touchLink(existing, input);
    return { account, link: updated };
  }

  const masked = input.maskedNumber?.trim();
  if (masked) {
    const match = getAccountByNumber(
      input.workspaceId,
      source,
      masked,
      input.currency ?? undefined,
    );
    if (match) {
      const link = insertLink(input, match.id);
      return { account: match, link };
    }
  }

  return createAndLink(input);
}

function createAndLink(input: LinkExternalAccountInput): LinkedExternalAccount {
  const masked = input.maskedNumber?.trim();
  const { account } = createAccountResult(input.workspaceId, {
    provider: input.source,
    kind: input.kind,
    number: masked || input.externalAccountId,
    label: input.label?.trim() || input.institution?.trim() || input.externalAccountId,
    currency: input.currency ?? "ILS",
  });
  const link = insertLink(input, account.id);
  return { account, link };
}

function insertLink(input: LinkExternalAccountInput, accountId: number): ExternalAccountLink {
  const db = getDb();
  db.prepare(
    `INSERT OR IGNORE INTO external_account_links
       (workspace_id, account_id, source, connection_id, external_account_id, institution,
        currency, last_seen_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now'))`,
  ).run(
    input.workspaceId,
    accountId,
    input.source,
    input.connectionId ?? null,
    input.externalAccountId,
    input.institution ?? null,
    input.currency?.toUpperCase() ?? null,
  );
  const link = findExternalAccountLink(input.workspaceId, input.source, input.externalAccountId);
  if (!link) throw new Error("failed to create external account link");
  return link;
}

function getAccountById(workspaceId: number, accountId: number): Account | null {
  return (
    (getDb()
      .prepare(
        `SELECT id, workspace_id AS workspaceId, provider, kind, number, label, currency,
                is_manual AS isManual, archived, created_at AS createdAt, updated_at AS updatedAt
         FROM accounts WHERE workspace_id = ? AND id = ?`,
      )
      .get(workspaceId, accountId) as Account | undefined) ?? null
  );
}

export function findTransactionByExternalId(
  workspaceId: number,
  source: string,
  externalId: string,
): { id: number } | null {
  return (
    (getDb()
      .prepare(
        `SELECT id FROM transactions
         WHERE workspace_id = ? AND external_source = ? AND external_id = ?`,
      )
      .get(workspaceId, source, externalId) as { id: number } | undefined) ?? null
  );
}

/**
 * Attach a stable external id to a transaction. A different row already owning the id wins: the
 * caller then treats the incoming row as the same movement and updates that row instead.
 */
export function attachTransactionExternalId(
  workspaceId: number,
  transactionId: number,
  source: string,
  externalId: string,
): boolean {
  return (
    getDb()
      .prepare(
        `UPDATE OR IGNORE transactions
         SET external_source = ?, external_id = ?
         WHERE workspace_id = ? AND id = ?`,
      )
      .run(source, externalId, workspaceId, transactionId).changes > 0
  );
}
