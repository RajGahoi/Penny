import { describe, expect, it, vi } from "vitest";

const calls = vi.hoisted(() => ({
  financy: vi.fn(async () => ({ success: true, accounts: [] })),
  moneytor: vi.fn(async () => ({ success: true, accounts: [] })),
  paypal: vi.fn(async () => ({ success: true, accounts: [] })),
  ibkr: vi.fn(async () => ({ success: true, accounts: [], securities: [] })),
  crypto: vi.fn(async () => ({ success: true, accounts: [], securities: [] })),
  shavve: vi.fn(async () => ({ success: false, accounts: [] })),
}));

vi.mock("@/server/financy/sync", () => ({ connectFinancy: calls.financy }));
vi.mock("@/server/moneytor/sync", () => ({ connectMoneytor: calls.moneytor }));
vi.mock("@/server/paypal/sync", () => ({ connectPayPal: calls.paypal }));
vi.mock("@/server/ibkr/sync", () => ({ connectIbkr: calls.ibkr }));
vi.mock("@/server/crypto/sync", () => ({ connectCrypto: calls.crypto }));
vi.mock("@/server/shavve/sync", () => ({ connectShavve: calls.shavve }));

import { runScrapeForProvider } from "@/server/sync/orchestrator";

const startDate = new Date("2026-05-01T00:00:00Z");
const base = {
  workspaceId: 7,
  workspaceName: "Home",
  credentialId: 3,
  credentials: { apiToken: "t" },
  startDate,
  syncRunId: 9,
  manualTwoFactor: false,
  send: vi.fn(),
};

describe("API connector dispatch", () => {
  it("routes each API provider to its own adapter with the workspace and start date", async () => {
    await runScrapeForProvider({ ...base, provider: "financy" });
    expect(calls.financy).toHaveBeenCalledWith(7, base.credentials, startDate);

    await runScrapeForProvider({ ...base, provider: "moneytor" });
    expect(calls.moneytor).toHaveBeenCalledWith(7, base.credentials, startDate);

    await runScrapeForProvider({ ...base, provider: "paypal" });
    expect(calls.paypal).toHaveBeenCalledWith(7, base.credentials, startDate);

    await runScrapeForProvider({ ...base, provider: "ibkr" });
    expect(calls.ibkr).toHaveBeenCalledWith(7, base.credentials, startDate);

    await runScrapeForProvider({ ...base, provider: "crypto" });
    expect(calls.crypto).toHaveBeenCalledWith(7, base.credentials, startDate);

    await runScrapeForProvider({ ...base, provider: "shavve" });
    expect(calls.shavve).toHaveBeenCalledWith(7, base.credentials, startDate);
  });
});
