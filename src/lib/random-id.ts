// Client-side ids for idempotency keys, saved views, imports and Pip.
//
// crypto.randomUUID is a secure-context API: it exists on localhost and HTTPS, but not when a
// phone opens the app over plain http://<lan-ip>:41234. Calling it directly threw before fetch,
// which broke every mutation from a LAN phone. Fall back to getRandomValues, which is available
// in insecure contexts, and only then to a non-secret local id so a mutation still reaches the
// server instead of failing in the browser.

interface RandomSource {
  randomUUID?: () => string;
  getRandomValues?: (array: Uint8Array) => Uint8Array;
}

/** Set the RFC 4122 version and variant bits, then format 16 bytes as a UUID. */
function uuidFromBytes(bytes: Uint8Array): string {
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x40;
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

let fallbackCounter = 0;

/** Last resort when the browser has no Web Crypto at all. Uniqueness, not secrecy. */
function fallbackUuid(): string {
  const bytes = new Uint8Array(16);
  const now = Date.now();
  fallbackCounter = (fallbackCounter + 1) >>> 0;
  for (let i = 0; i < 6; i += 1) bytes[i] = Math.floor(now / 2 ** (8 * i)) & 0xff;
  bytes[6] = (fallbackCounter >>> 24) & 0xff;
  bytes[7] = (fallbackCounter >>> 16) & 0xff;
  bytes[8] = (fallbackCounter >>> 8) & 0xff;
  bytes[9] = fallbackCounter & 0xff;
  for (let i = 10; i < 16; i += 1) bytes[i] = Math.floor(Math.random() * 256);
  return uuidFromBytes(bytes);
}

/**
 * A UUID that works in a secure context and on a LAN phone over plain HTTP.
 * Pass a source only in tests; product code uses the browser's Web Crypto.
 */
export function randomId(source: RandomSource | undefined = globalThis.crypto): string {
  if (source?.randomUUID) {
    try {
      return source.randomUUID();
    } catch {
      // Some polyfills expose it but throw outside a secure context.
    }
  }
  if (source?.getRandomValues) {
    const bytes = new Uint8Array(16);
    source.getRandomValues(bytes);
    return uuidFromBytes(bytes);
  }
  return fallbackUuid();
}
