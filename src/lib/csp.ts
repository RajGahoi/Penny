const DEV = process.env.NODE_ENV === "development";

export function contentSecurityPolicy(nonce: string, legacy = false): string {
  const scriptSrc = legacy
    ? `script-src 'self' 'unsafe-inline'${DEV ? " 'unsafe-eval'" : ""}`
    : `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${DEV ? " 'unsafe-eval'" : ""}`;
  return [
    "default-src 'self'",
    scriptSrc,
    "script-src-attr 'none'",
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self' data:",
    "img-src 'self' data: blob:",
    "connect-src 'self' ws://127.0.0.1:* ws://localhost:*",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join("; ");
}
