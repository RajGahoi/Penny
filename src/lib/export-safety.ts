const SENSITIVE_COLUMN =
  /pass(word)?|secret|token|api[_-]?key|encrypted|auth[_-]?tag|cookie|credential/i;

/** Never copy a secret column into a plaintext workspace export. */
export function isSafeColumn(name: string): boolean {
  return !SENSITIVE_COLUMN.test(name);
}

/** SQLite identifier quoting for the fixed allowlist of table and column names. */
export function quoteIdent(name: string): string {
  return `"${name.replaceAll('"', '""')}"`;
}
