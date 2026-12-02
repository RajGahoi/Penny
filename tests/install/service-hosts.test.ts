import { describe, expect, it } from "vitest";
import {
  MANAGED_LINE,
  MARKER_END,
  MARKER_START,
  buildManagedBlock,
  hasAnyBlock,
  hasCurrentBlock,
  stripBlock,
  stripManagedBlock,
} from "../../scripts/service/hosts.mjs";

describe("managed /etc/hosts block", () => {
  it("builds the block with both markers and the loopback line", () => {
    const block = buildManagedBlock("\n");
    expect(block).toContain(MARKER_START);
    expect(block).toContain(MARKER_END);
    expect(block).toContain("127.0.0.1\tpenny.localhost");
  });

  it("is idempotent: adding the block twice leaves one block", () => {
    const once = `127.0.0.1 localhost\n${buildManagedBlock("\n")}`;
    const twice = once + buildManagedBlock("\n");
    expect(hasCurrentBlock(once)).toBe(true);
    expect(hasAnyBlock(twice)).toBe(true);
    expect(stripManagedBlock(twice).match(new RegExp(MARKER_START, "g"))).toBeNull();
  });

  it("removes the block and keeps unrelated lines", () => {
    const original = "127.0.0.1 localhost\n10.0.0.5 printer\n";
    const content = original + buildManagedBlock("\n");
    expect(stripManagedBlock(content)).toBe(original);
  });

  it("handles CRLF without leaving a doubled blank line", () => {
    const crlf = "\r\n";
    const original = `127.0.0.1 localhost${crlf}10.0.0.5 printer${crlf}`;
    const content = original + buildManagedBlock(crlf);
    expect(stripManagedBlock(content)).toBe(original);
  });

  it("marks an altered managed line as not current, so it can be refreshed", () => {
    const stale = buildManagedBlock("\n").replace(MANAGED_LINE, "127.0.0.1\told.localhost");
    expect(hasAnyBlock(stale)).toBe(true);
    expect(hasCurrentBlock(stale)).toBe(false);
  });

  it("removes an orphan start marker instead of claiming success without changing the file", () => {
    const content = `127.0.0.1 localhost\n${MARKER_START}\n# broken block\n127.0.0.1\tpenny.localhost\n`;
    const result = stripBlock(content, MARKER_START, MARKER_END);
    expect(result.malformed).toBe(true);
    expect(result.content).toBe("127.0.0.1 localhost\n");
    expect(hasAnyBlock(stripManagedBlock(content))).toBe(false);
  });
});
