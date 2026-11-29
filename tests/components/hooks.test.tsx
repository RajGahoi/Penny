import { QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const sonner = vi.hoisted(() => ({ toastSuccess: vi.fn(), toastError: vi.fn() }));
vi.mock("sonner", () => ({
  toast: { success: sonner.toastSuccess, error: sonner.toastError },
}));

import { useHousehold } from "@/hooks/use-household";
import { usePlan } from "@/hooks/use-plan";
import { usePrivacyMode } from "@/hooks/use-privacy-mode";
import { useSyncErrorText } from "@/hooks/use-sync-error-text";
import { useUndoableDelete } from "@/hooks/use-undoable-delete";
import { EMPTY_HOUSEHOLD } from "@/lib/household";
import { SYNC_ERRORS } from "@/lib/sync-errors";
import { createTestQueryClient, jsonResponse, stubFetch } from "./helpers";

function wrapper({ children }: { children: ReactNode }) {
  const client = createTestQueryClient();
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

beforeEach(() => {
  sonner.toastSuccess.mockClear();
  sonner.toastError.mockClear();
});

describe("usePrivacyMode", () => {
  it("flips the document flag and the cookie, and follows the change event", () => {
    const { result } = renderHook(() => usePrivacyMode());
    expect(result.current[0]).toBe(false);

    act(() => result.current[1]());

    expect(document.documentElement.dataset.privacy).toBe("on");
    expect(document.cookie).toContain("privacy_mode=on");
    expect(result.current[0]).toBe(true);

    act(() => result.current[1]());

    expect(document.documentElement.dataset.privacy).toBe("off");
    expect(document.cookie).toContain("privacy_mode=off");
    expect(result.current[0]).toBe(false);
  });
});

describe("useSyncErrorText", () => {
  it("maps a known scraper failure to its translation and keeps the detail", () => {
    const { result } = renderHook(() => useSyncErrorText());
    expect(result.current(`${SYNC_ERRORS.network} (ECONNRESET)`)).toEqual({
      message: "syncErrors.network",
      detail: "ECONNRESET",
    });
  });

  it("replaces unknown English text with a generic Hebrew line and keeps the raw detail", () => {
    const { result } = renderHook(() => useSyncErrorText());
    expect(result.current("something the scraper said")).toEqual({
      message: "syncErrors.unknown",
      detail: "something the scraper said",
    });
  });

  it("passes a Hebrew message through untouched", () => {
    const { result } = renderHook(() => useSyncErrorText());
    expect(result.current("הבנק חסם את הכניסה")).toEqual({
      message: "הבנק חסם את הכניסה",
      detail: null,
    });
  });
});

describe("useHousehold", () => {
  it("reads the stored household and saves a merged patch", async () => {
    const stored = { ...EMPTY_HOUSEHOLD, incomeShape: "salaried" as const };
    const fetch = stubFetch((input, init) => {
      if (init?.method === "PUT") return jsonResponse({ household: stored });
      return jsonResponse({ household: stored });
    });

    const { result } = renderHook(() => useHousehold(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.household.incomeShape).toBe("salaried");

    await act(async () => {
      result.current.save({ gentleMode: true });
    });

    await waitFor(() => expect(sonner.toastSuccess).toHaveBeenCalledWith("common.saved"));
    const put = fetch.mock.calls.find(([, init]) => init?.method === "PUT");
    expect(JSON.parse(String(put?.[1]?.body))).toMatchObject({
      household: { incomeShape: "salaried", gentleMode: true },
    });
  });

  it("rolls the optimistic change back when the save fails", async () => {
    const stored = { ...EMPTY_HOUSEHOLD, gentleMode: false };
    stubFetch((input, init) => {
      if (init?.method === "PUT") return jsonResponse({ error: "nope" }, 500);
      return jsonResponse({ household: stored });
    });

    const { result } = renderHook(() => useHousehold(), { wrapper });
    await waitFor(() => expect(result.current.loading).toBe(false));

    await act(async () => {
      result.current.save({ gentleMode: true });
    });

    await waitFor(() => expect(result.current.saving).toBe(false));
    expect(result.current.household.gentleMode).toBe(false);
    expect(sonner.toastError).toHaveBeenCalled();
  });
});

describe("usePlan", () => {
  it("starts from defaults, loads the stored plan and saves a patch onto it", async () => {
    const stored = { monthStartDay: 10, homeStyle: "classic", retirementAge: 60 };
    const fetch = stubFetch((input, init) => {
      if (init?.method === "PUT") return jsonResponse({ plan: { ...stored, simpleMode: true } });
      return jsonResponse({ plan: stored });
    });

    const { result } = renderHook(() => usePlan(), { wrapper });
    expect(result.current.plan.monthStartDay).toBe(1);
    await waitFor(() => expect(result.current.loaded).toBe(true));
    expect(result.current.plan.monthStartDay).toBe(10);

    await act(async () => {
      await result.current.update({ simpleMode: true });
    });

    const put = fetch.mock.calls.find(([, init]) => init?.method === "PUT");
    expect(JSON.parse(String(put?.[1]?.body))).toEqual({
      plan: expect.objectContaining({ monthStartDay: 10, homeStyle: "classic", simpleMode: true }),
    });
  });

  it("reports a failed load", async () => {
    stubFetch(() => jsonResponse({ error: "down" }, 500));
    const { result } = renderHook(() => usePlan(), { wrapper });
    await waitFor(() => expect(result.current.failed).toBe(true));
  });
});

describe("useUndoableDelete", () => {
  it("deletes at once and saves the item again from the undo action", async () => {
    const fetch = stubFetch(() => jsonResponse({ success: true }));
    const item = { id: 4, name: "Car", amount: 90000 };

    const { result } = renderHook(
      () =>
        useUndoableDelete(
          "goal",
          "netWorth",
          (row) => row.id as number,
          (row) => String(row.name),
        ),
      { wrapper },
    );

    await act(async () => {
      await result.current.mutateAsync(item);
    });

    const del = fetch.mock.calls.find(([, init]) => init?.method === "DELETE");
    expect(String(del?.[0])).toContain("/api/plan?kind=goal&id=4");
    expect(sonner.toastSuccess).toHaveBeenCalledWith("investments.deletedName", expect.any(Object));

    const options = sonner.toastSuccess.mock.calls[0][1] as {
      action: { label: string; onClick: () => void };
    };
    expect(options.action.label).toBe("investments.undo");

    await act(async () => {
      options.action.onClick();
      await Promise.resolve();
    });

    await waitFor(() =>
      expect(fetch.mock.calls.some(([, init]) => init?.method === "POST")).toBe(true),
    );
    const post = fetch.mock.calls.find(([, init]) => init?.method === "POST");
    expect(JSON.parse(String(post?.[1]?.body))).toMatchObject({
      kind: "goal",
      item: { name: "Car", amount: 90000 },
    });
    expect(JSON.parse(String(post?.[1]?.body)).item.id).toBeUndefined();
  });

  it("reports a failed delete", async () => {
    stubFetch(() => jsonResponse({ error: "no" }, 500));
    const { result } = renderHook(
      () =>
        useUndoableDelete(
          "policy",
          "plan",
          (row) => row.id as number,
          () => "",
        ),
      { wrapper },
    );

    await act(async () => {
      await result.current.mutateAsync({ id: 1 }).catch(() => undefined);
    });

    expect(sonner.toastError).toHaveBeenCalledWith("investments.deleteFailed");
  });
});
