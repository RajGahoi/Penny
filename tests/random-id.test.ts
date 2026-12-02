import { webcrypto } from "node:crypto";
import { describe, expect, it } from "vitest";
import { randomId } from "@/lib/random-id";

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

const getRandomValues = (array: Uint8Array): Uint8Array => {
  const bytes = new Uint8Array(array.length);
  webcrypto.getRandomValues(bytes);
  array.set(bytes);
  return array;
};

describe("randomId", () => {
  it("uses randomUUID when the browser has it", () => {
    expect(randomId({ randomUUID: () => "11111111-1111-4111-8111-111111111111" })).toBe(
      "11111111-1111-4111-8111-111111111111",
    );
  });

  it("builds a v4 UUID from getRandomValues when randomUUID is missing", () => {
    // This is the LAN-phone case: http://<private-ip>:41234 is not a secure context, so
    // crypto.randomUUID is either absent or throws while crypto.getRandomValues still exists.
    expect(randomId({ getRandomValues })).toMatch(UUID_V4);
  });

  it("falls back when randomUUID throws in an insecure context", () => {
    const insecure = {
      randomUUID: () => {
        throw new TypeError("crypto.randomUUID is not a function");
      },
      getRandomValues,
    };
    expect(randomId(insecure)).toMatch(UUID_V4);
  });

  it("returns a local id when the browser has no Web Crypto at all", () => {
    expect(randomId({})).toMatch(UUID_V4);
  });

  it("does not repeat ids across calls", () => {
    const ids = new Set(Array.from({ length: 200 }, () => randomId({ getRandomValues })));
    expect(ids.size).toBe(200);
  });
});
