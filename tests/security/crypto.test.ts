import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";

// L6 security: the data key and AES-GCM envelope. A wrapped bank password must not decrypt after
// a single flipped byte, and the key file must not be readable by other OS users.
process.env.PENNY_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "penny-crypto-"));

type Encryption = typeof import("@/server/lib/encryption");
let encryption: Encryption;

beforeAll(async () => {
  globalThis.__pennyDataKey = undefined;
  encryption = await import("@/server/lib/encryption");
});

describe("data key", () => {
  it("creates a 32-byte key once and reuses it", () => {
    const key = encryption.getKey();
    expect(key).toHaveLength(32);
    expect(encryption.getKey().equals(key)).toBe(true);
    expect(fs.existsSync(encryption.keyPath())).toBe(true);
  });

  it("writes the key file owner-only on POSIX", () => {
    if (process.platform === "win32") return;
    const mode = fs.statSync(encryption.keyPath()).mode & 0o777;
    expect(mode).toBe(0o600);
    expect(() =>
      encryption.assertKeyFileMode(fs.statSync(encryption.keyPath()), "key"),
    ).not.toThrow();
  });

  it("refuses a key file that another user could read", () => {
    if (process.platform === "win32") return;
    const fake = path.join(path.dirname(encryption.keyPath()), "loose-key");
    fs.writeFileSync(fake, "00".repeat(32));
    fs.chmodSync(fake, 0o644);
    expect(() => encryption.assertKeyFileMode(fs.statSync(fake), fake)).toThrow();
  });
});

describe("AES-GCM envelope", () => {
  it("round-trips Unicode text", () => {
    const plain = "סיסמה סודית 1234 🔐 with ascii";
    expect(encryption.decrypt(encryption.encrypt(plain))).toBe(plain);
  });

  it("uses a fresh IV, so the same plaintext encrypts differently", () => {
    const a = encryption.encrypt("same");
    const b = encryption.encrypt("same");
    expect(a.iv.equals(b.iv)).toBe(false);
    expect(a.encrypted.equals(b.encrypted)).toBe(false);
  });

  it("refuses a flipped ciphertext, tag or IV", () => {
    const data = encryption.encrypt("bank password");

    const ciphertext = { ...data, encrypted: Buffer.from(data.encrypted) };
    ciphertext.encrypted[0] ^= 0xff;
    expect(() => encryption.decrypt(ciphertext)).toThrow();

    const tag = { ...data, authTag: Buffer.from(data.authTag) };
    tag.authTag[0] ^= 0xff;
    expect(() => encryption.decrypt(tag)).toThrow();

    const iv = { ...data, iv: Buffer.from(data.iv) };
    iv.iv[0] ^= 0xff;
    expect(() => encryption.decrypt(iv)).toThrow();
  });

  it("refuses a truncated tag", () => {
    const data = encryption.encrypt("bank password");
    expect(() => encryption.decrypt({ ...data, authTag: data.authTag.subarray(0, 8) })).toThrow();
  });

  it("fails closed after the key changes", () => {
    const data = encryption.encrypt("bank password");
    const previous = Buffer.from(encryption.getKey());
    encryption.setKeyInMemory(Buffer.alloc(32, 7));
    expect(() => encryption.decrypt(data)).toThrow();
    encryption.setKeyInMemory(previous);
  });
});
