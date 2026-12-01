import { describe, expect, it } from "vitest";
import { isSafeColumn, quoteIdent } from "@/lib/export-safety";

describe("export safety", () => {
  it("keeps ordinary financial columns", () => {
    expect(isSafeColumn("description")).toBe(true);
    expect(isSafeColumn("charged_amount")).toBe(true);
    expect(isSafeColumn("workspace_id")).toBe(true);
  });

  it("rejects secret-looking columns", () => {
    expect(isSafeColumn("password")).toBe(false);
    expect(isSafeColumn("api_key")).toBe(false);
    expect(isSafeColumn("access_token")).toBe(false);
    expect(isSafeColumn("encrypted_value")).toBe(false);
    expect(isSafeColumn("auth_tag")).toBe(false);
    expect(isSafeColumn("cookie")).toBe(false);
  });

  it("quotes identifiers", () => {
    expect(quoteIdent("transactions")).toBe('"transactions"');
    expect(quoteIdent('weird"name')).toBe('"weird""name"');
  });
});
