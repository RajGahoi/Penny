// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";
import { PIP_EVENT, pip } from "@/lib/pip-bus";

describe("Pip event bus", () => {
  it("dispatches a typed reaction on window", () => {
    const received = vi.fn();
    window.addEventListener(PIP_EVENT, received);
    pip({ kind: "play", action: "success" });
    expect(received).toHaveBeenCalledTimes(1);
    expect((received.mock.calls[0][0] as CustomEvent).detail).toEqual({
      kind: "play",
      action: "success",
    });
    window.removeEventListener(PIP_EVENT, received);
  });

  it("does nothing when there is no window", () => {
    vi.stubGlobal("window", undefined);
    expect(() => pip({ kind: "waiting", on: true })).not.toThrow();
    vi.unstubAllGlobals();
  });
});
