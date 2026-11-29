import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { decryptBackup, encryptBackup, MIN_PASSPHRASE } from "@/server/lib/portable-backup";
import { fuzzOptions } from "./support";

// L6 fuzz: the encrypted backup is the only file a user is told to keep forever. Tampering,
// truncation, a flipped version byte and a wrong cost parameter must all fail closed, and a
// random file must never be mistaken for a backup.

const passphrase = fc.string({ minLength: MIN_PASSPHRASE, maxLength: 40 });

describe("encrypted backup", () => {
  it("round-trips arbitrary bytes", async () => {
    await fc.assert(
      fc.asyncProperty(fc.uint8Array({ maxLength: 2048 }), passphrase, (plain, pass) => {
        const file = encryptBackup(Buffer.from(plain), pass);
        expect(decryptBackup(file, pass).equals(Buffer.from(plain))).toBe(true);
      }),
      { ...fuzzOptions, numRuns: Math.min(fuzzOptions.numRuns, 3) },
    );
  }, 120_000);

  it("refuses a wrong passphrase", () => {
    const file = encryptBackup(Buffer.from("data"), "correct-passphrase");
    expect(() => decryptBackup(file, "another-passphrase")).toThrow("badPassphrase");
  }, 120_000);

  it("refuses a flipped tag and a flipped body byte", () => {
    const file = encryptBackup(Buffer.from("some payload"), "correct-passphrase");

    const tagFlip = Buffer.from(file);
    tagFlip[tagFlip.length - 10] ^= 0xff;
    expect(() => decryptBackup(tagFlip, "correct-passphrase")).toThrow("badPassphrase");

    const bodyFlip = Buffer.from(file);
    bodyFlip[bodyFlip.length - 1] ^= 0xff;
    expect(() => decryptBackup(bodyFlip, "correct-passphrase")).toThrow("badPassphrase");
  }, 120_000);

  it("refuses truncation, a bad version byte and an impossible cost", () => {
    const file = encryptBackup(Buffer.from("some payload"), "correct-passphrase");

    expect(() => decryptBackup(file.subarray(0, file.length - 1), "correct-passphrase")).toThrow(
      "badPassphrase",
    );
    expect(() => decryptBackup(file.subarray(0, 10), "correct-passphrase")).toThrow("badFile");

    const versionFlip = Buffer.from(file);
    versionFlip[0] ^= 0xff;
    expect(() => decryptBackup(versionFlip, "correct-passphrase")).toThrow("badFile");

    const costFlip = Buffer.from(file);
    costFlip[8] = 99;
    expect(() => decryptBackup(costFlip, "correct-passphrase")).toThrow("badFile");
  }, 120_000);

  it("never treats random bytes as a backup", () => {
    fc.assert(
      fc.property(fc.uint8Array({ maxLength: 256 }), (bytes) => {
        expect(() => decryptBackup(Buffer.from(bytes), "correct-passphrase")).toThrow();
      }),
      { ...fuzzOptions, numRuns: Math.min(fuzzOptions.numRuns, 40) },
    );
  }, 120_000);
});
