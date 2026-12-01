import { pennyEnv } from "./legacy-names";

const LOOPBACK = new Set(["localhost", "127.0.0.1", "[::1]"]);

export const OLLAMA_URL_ERROR =
  "The Ollama address must point to this computer (localhost). To use Ollama on another machine, set PENNY_ALLOW_REMOTE_OLLAMA=1.";

const NEXT_PATH_BASE = "http://penny.invalid";

export function safeNextPath(value: unknown): string {
  if (typeof value !== "string" || value.length === 0 || value.length > 2048) return "/";
  if (!value.startsWith("/") || value.startsWith("//")) return "/";
  if (/[\\\u0000-\u001f\u007f]/.test(value) || /%5c/i.test(value)) return "/";
  const url = new URL(value, NEXT_PATH_BASE);
  if (url.origin !== NEXT_PATH_BASE) return "/";
  return `${url.pathname}${url.search}${url.hash}`;
}

/**
 * The Ollama URL reduced to its origin, or null. Only loopback is accepted unless remote Ollama is explicitly
 * allowed: otherwise anyone able to change this setting could send transaction descriptions to their own server.
 */
export function normalizeOllamaUrl(
  value: string,
  allowRemote = pennyEnv("ALLOW_REMOTE_OLLAMA") === "1",
): string | null {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;
  if (url.username || url.password) return null;
  if (!allowRemote && !LOOPBACK.has(url.hostname)) return null;
  return url.origin;
}
