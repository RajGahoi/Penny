// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const prefs = vi.hoisted(() => ({ reduced: false }));
vi.mock("@/lib/a11y-prefs", () => ({ motionReduced: () => prefs.reduced }));

import { confetti } from "@/lib/confetti";

const context = () =>
  ({
    scale: vi.fn(),
    clearRect: vi.fn(),
    save: vi.fn(),
    restore: vi.fn(),
    translate: vi.fn(),
    rotate: vi.fn(),
    fillRect: vi.fn(),
    globalAlpha: 1,
    fillStyle: "",
  }) as unknown as CanvasRenderingContext2D;

beforeEach(() => {
  prefs.reduced = false;
  document.body.innerHTML = "";
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("confetti", () => {
  it("does nothing when motion is reduced", () => {
    prefs.reduced = true;
    confetti();
    expect(document.querySelector("canvas")).toBeNull();
  });

  it("does nothing without a window", () => {
    vi.stubGlobal("window", undefined);
    expect(() => confetti()).not.toThrow();
    expect(document.querySelector("canvas")).toBeNull();
  });

  it("returns early and removes the canvas when 2D is unavailable", () => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    confetti();
    expect(document.querySelector("canvas")).toBeNull();
  });

  it("animates, then removes the canvas when the duration ends", () => {
    const ctx = context();
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(ctx);
    let frame: ((now: number) => void) | undefined;
    vi.stubGlobal("requestAnimationFrame", (cb: (now: number) => void) => {
      frame = cb;
      return 1;
    });
    confetti({ count: 2, durationMs: 10 });
    const canvas = document.querySelector("canvas")!;
    expect(canvas).not.toBeNull();
    frame!(performance.now() + 20);
    expect(ctx.fillRect).toHaveBeenCalled();
    expect(document.querySelector("canvas")).toBeNull();
  });
});
