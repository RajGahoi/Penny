import { vi } from "vitest";

// One stable router per test file: components subscribe to this object, and a fresh object on each
// render would retrigger every effect that depends on it.
export const router = {
  push: vi.fn(),
  replace: vi.fn(),
  back: vi.fn(),
  forward: vi.fn(),
  refresh: vi.fn(),
  prefetch: vi.fn(),
};

export const pathname = "/";

export function useRouter() {
  return router;
}

export function usePathname(): string {
  return pathname;
}

export function useSearchParams(): URLSearchParams {
  return new URLSearchParams();
}

export function useParams<T extends Record<string, string>>(): T {
  return {} as T;
}

export function useSelectedLayoutSegment(): string | null {
  return null;
}

export function useSelectedLayoutSegments(): string[] {
  return [];
}

export function redirect(url: string): never {
  throw new Error(`NEXT_REDIRECT:${url}`);
}

export function permanentRedirect(url: string): never {
  throw new Error(`NEXT_REDIRECT:${url}`);
}

export function notFound(): never {
  throw new Error("NEXT_NOT_FOUND");
}
