import { afterEach, describe, expect, it, vi } from "vitest";
import {
  addCalendarReminder,
  deleteCalendarReminder,
  getBusinessProfile,
  completeSuggestion,
  deleteInboxDocument,
  getBusinessVat,
  getCalendar,
  getInbox,
  getInboxAccounts,
  getInboxDocument,
  getToday,
  saveBusinessProfile,
  updateInbox,
  uploadInbox,
} from "@/lib/api";

const respond = (body: unknown) =>
  new Response(JSON.stringify(body), {
    status: 200,
    headers: { "content-type": "application/json" },
  });

afterEach(() => vi.unstubAllGlobals());

describe("autopilot API client", () => {
  it("calls the new endpoints with the right shapes", async () => {
    const fetchMock = vi.fn(async () =>
      respond({ success: true, documents: [], pending: 0, accounts: [] }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await getToday();
    await getInbox();
    await getInbox("needs_review");
    await getInboxAccounts();
    await getInboxDocument(1);
    await updateInbox(1, { action: "approve", edits: { accountId: 2 } });
    await getBusinessProfile();
    await saveBusinessProfile({ profile: { taxReservePct: 20 } });
    await getBusinessVat("2026-11-01", "2026-11-30");
    await addCalendarReminder({ title: "Renew", date: "2026-12-01" });
    await deleteCalendarReminder(1);
    await getCalendar("2026-11-01", "2026-11-30");
    await completeSuggestion("insight:1");
    await deleteInboxDocument(1);

    const file = new File([new Uint8Array([1, 2, 3])], "a.csv", { type: "text/csv" });
    await uploadInbox(file, "statement", true);

    expect(fetchMock).toHaveBeenCalled();
    const calls = fetchMock.mock.calls as unknown as [string, RequestInit?][];
    const bodies = calls.map(([, init]) => init?.body).filter(Boolean);
    expect(bodies.some((body) => body instanceof FormData)).toBe(true);
    expect(bodies.some((body) => typeof body === "string" && body.includes("approve"))).toBe(true);
  });
});
