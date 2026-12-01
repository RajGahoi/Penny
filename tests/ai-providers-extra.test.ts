import { beforeEach, describe, expect, it, vi } from "vitest";

// L1: the provider adapters and the factory. Request building, a non-2xx reply and malformed model
// output must be observable, and a missing or locked key must return null instead of an adapter
// that fails later at the first transaction.
const fetchExternalMock = vi.hoisted(() => vi.fn());
const runCliAgentMock = vi.hoisted(() => vi.fn());
const state = vi.hoisted(() => ({
  store: {} as Record<string, string | null>,
  locked: false,
  getGlobalSetting: vi.fn((key: string) => state.store[key] ?? null),
}));

vi.mock("@/server/lib/fetch-external", () => ({ fetchExternal: fetchExternalMock }));
vi.mock("@/server/ai/cli-agent", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/server/ai/cli-agent")>();
  return { ...actual, runCliAgent: runCliAgentMock };
});
vi.mock("@/server/db/queries/settings", () => ({ getGlobalSetting: state.getGlobalSetting }));
vi.mock("@/server/lib/encryption", () => ({
  isKeyLocked: () => state.locked,
  decrypt: () => Buffer.from("decrypted-api-key"),
}));

const transactions = [{ index: 0, description: "Shop", amount: -10, kind: "expense" }] as never;
const categories = [{ name: "Food" }, { name: "Transport" }] as never;

describe("OpenAIProvider", () => {
  beforeEach(() => {
    fetchExternalMock.mockReset();
  });

  it("posts the prompt and parses a valid category answer", async () => {
    fetchExternalMock.mockResolvedValue({
      ok: true,
      json: async () => ({
        choices: [
          {
            message: {
              content: '[{"index":0,"categoryName":"Food","confidence":6}]',
            },
          },
        ],
      }),
    });
    const { OpenAIProvider } = await import("@/server/ai/providers/openai");
    const result = await new OpenAIProvider("key", "test-model").categorize(
      transactions,
      categories,
    );

    expect(result).toEqual([{ index: 0, categoryName: "Food", isNew: false, confidence: 6 }]);
    expect(fetchExternalMock).toHaveBeenCalledTimes(1);
    const [url, init, timeout] = fetchExternalMock.mock.calls[0] as [
      string,
      { headers: Record<string, string>; body: string },
      number,
    ];
    expect(url).toContain("api.openai.com");
    expect(init.headers.Authorization).toBe("Bearer key");
    expect(JSON.parse(init.body).model).toBe("test-model");
    expect(timeout).toBe(120_000);
  });

  it("throws a readable error on a non-2xx reply", async () => {
    fetchExternalMock.mockResolvedValue({ ok: false, status: 429 });
    const { OpenAIProvider } = await import("@/server/ai/providers/openai");
    await expect(new OpenAIProvider("key").categorize(transactions, categories)).rejects.toThrow(
      /OpenAI request failed: 429/,
    );
  });

  it("returns an empty mapping for malformed model output", async () => {
    fetchExternalMock.mockResolvedValue({
      ok: true,
      json: async () => ({ choices: [{ message: { content: "not json" } }] }),
    });
    const { OpenAIProvider } = await import("@/server/ai/providers/openai");
    await expect(new OpenAIProvider("key").categorize(transactions, categories)).resolves.toEqual(
      [],
    );
  });
});

describe("CliAgentProvider", () => {
  beforeEach(() => {
    runCliAgentMock.mockReset();
  });

  it("passes a JSON-only prompt to the agent and parses the reply", async () => {
    runCliAgentMock.mockResolvedValue('[{"index":0,"categoryName":"Food"}]');
    const { CliAgentProvider } = await import("@/server/ai/providers/cli-agent");
    const result = await new CliAgentProvider("codex").categorize(transactions, categories);
    expect(result).toEqual([{ index: 0, categoryName: "Food", isNew: false }]);
    expect(runCliAgentMock.mock.calls[0][1]).toContain("Do not use any tools or read files");
  });

  it("propagates an agent failure", async () => {
    runCliAgentMock.mockRejectedValue(new Error("agent timed out"));
    const { CliAgentProvider } = await import("@/server/ai/providers/cli-agent");
    await expect(
      new CliAgentProvider("codex").categorize(transactions, categories),
    ).rejects.toThrow(/agent timed out/);
  });
});

describe("createAIProvider", () => {
  beforeEach(() => {
    state.store = {};
    state.locked = false;
    state.getGlobalSetting.mockClear();
  });

  it("returns null for an unset provider and for a missing or locked key", async () => {
    const { createAIProvider } = await import("@/server/ai/factory");
    expect(createAIProvider()).toBeNull();

    state.store.ai_provider = "claude";
    expect(createAIProvider()).toBeNull();
    state.store.ai_api_key_encrypted = "00";
    state.store.ai_api_key_iv = "00";
    state.store.ai_api_key_auth_tag = "00";
    state.locked = true;
    expect(createAIProvider()).toBeNull();
  });

  it("builds each registered provider", async () => {
    const { createAIProvider } = await import("@/server/ai/factory");
    const { ClaudeProvider } = await import("@/server/ai/providers/claude");
    const { OpenAIProvider } = await import("@/server/ai/providers/openai");
    const { OllamaProvider } = await import("@/server/ai/providers/ollama");
    const { CliAgentProvider } = await import("@/server/ai/providers/cli-agent");

    state.store.ai_provider = "claude";
    state.store.ai_api_key_encrypted = "00";
    state.store.ai_api_key_iv = "00";
    state.store.ai_api_key_auth_tag = "00";
    expect(createAIProvider()).toBeInstanceOf(ClaudeProvider);

    state.store.ai_provider = "openai";
    state.store.ai_openai_key_encrypted = "00";
    state.store.ai_openai_key_iv = "00";
    state.store.ai_openai_key_auth_tag = "00";
    expect(createAIProvider()).toBeInstanceOf(OpenAIProvider);

    state.store.ai_provider = "ollama";
    state.store.ai_ollama_url = "http://127.0.0.1:11434";
    state.store.ai_ollama_model = "llama3.1";
    expect(createAIProvider()).toBeInstanceOf(OllamaProvider);

    state.store.ai_provider = "codex";
    expect(createAIProvider()).toBeInstanceOf(CliAgentProvider);
  });
});
