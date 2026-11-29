import type Database from "better-sqlite3";
import fc from "fast-check";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { fuzzOptions } from "../fuzz/support";

// L6 security: secrets must not survive a log line, an audit row or a cloud prompt. The pattern
// rules are the last line of defence, so they get a property test as well as examples.
process.env.PENNY_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "penny-redact-"));

const { redact, redactKnownSecrets, redactError } = await import("@/server/lib/redact");
const { writeAudit } = await import("@/server/audit/audit");

const SECRET = fc.string({ minLength: 12, maxLength: 40 }).filter((s) => /^[A-Za-z0-9]+$/.test(s));

describe("redact", () => {
  it("removes key=value, JSON, bearer, API keys, emails, cards, IBANs, phones and long ids", () => {
    const text = [
      "password=hunter2hunter2",
      '{"token":"abc123abc123"}',
      "Authorization: Bearer abcdefghijklmnop",
      "key sk-abcdefghijklmnopqrstuv",
      "mail me at someone@example.co.il",
      "card 4111 1111 1111 1111",
      "iban IL620108000000099999999",
      "phone 054-123-4567",
      "id 123456789",
    ].join("\n");

    const out = redact(text);
    for (const secret of [
      "hunter2hunter2",
      "abc123abc123",
      "abcdefghijklmnop",
      "sk-abcdefghijklmnopqrstuv",
      "someone@example.co.il",
      "4111 1111 1111 1111",
      "IL620108000000099999999",
      "054-123-4567",
      "123456789",
    ]) {
      expect(out, secret).not.toContain(secret);
    }
  });

  it("never leaves a fuzzed password value after password=", () => {
    fc.assert(
      fc.property(SECRET, (secret) => {
        expect(redact(`login failed password=${secret}`)).not.toContain(secret);
        expect(redact(`{"password":"${secret}"}`)).not.toContain(secret);
      }),
      fuzzOptions,
    );
  });

  it("replaces a stored secret verbatim, even when it matches no pattern", () => {
    expect(redactKnownSecrets("login failed for 1234/Passw0rd!", ["Passw0rd!"])).toBe(
      "login failed for 1234/[redacted]",
    );
    // Too short to replace without mangling unrelated text.
    expect(redactKnownSecrets("abc abc", ["abc"])).toBe("abc abc");
  });

  it("drops stack traces from an error", () => {
    const error = new Error("password=hunter2hunter2");
    error.stack = "stack with password=hunter2hunter2";
    expect(redactError(error)).toBe("Error: password=[redacted]");
  });
});

describe("audit rows", () => {
  let db: Database.Database;

  beforeAll(async () => {
    db = (await import("@/server/db")).getDb();
  });

  it("records an actor, action and redacted payload", () => {
    writeAudit({
      workspaceId: 1,
      actor: "owner",
      action: "settings.update",
      entityType: "settings",
      entityId: 1,
      before: { password: "hunter2hunter2", accountNumber: "123456", theme: "dark" },
      after: { token: "abc123abc123", theme: "light" },
    });

    const row = db
      .prepare(
        "SELECT actor, action, entity_type, before_json, after_json FROM audit_log ORDER BY id DESC LIMIT 1",
      )
      .get() as {
      actor: string;
      action: string;
      entity_type: string;
      before_json: string;
      after_json: string;
    };

    expect(row).toMatchObject({
      actor: "owner",
      action: "settings.update",
      entity_type: "settings",
    });
    expect(row.before_json).not.toContain("hunter2hunter2");
    expect(row.before_json).not.toContain("123456");
    expect(row.after_json).not.toContain("abc123abc123");
    expect(row.before_json).toContain("dark");
  });

  it("never throws for an unserialisable payload", () => {
    const circular: Record<string, unknown> = {};
    circular.self = circular;
    expect(() =>
      writeAudit({
        actor: "owner",
        action: "audit.test",
        entityType: "test",
        before: circular,
      }),
    ).not.toThrow();
  });
});
