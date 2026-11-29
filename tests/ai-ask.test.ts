import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

// L6: the free-form answer path. It must return null when nothing is configured, never call a
// provider with a missing key, and pass aggregated numbers only.
process.env.PENNY_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "penny-ask-"));

const anthropicCreate = vi.hoisted(() => vi.fn());
vi.mock("@anthropic-ai/sdk", () => ({
  default: class {
    messages = { create: anthropicCreate };
  },
}));

const fetchMock = vi.fn();
vi.stubGlobal("fetch", fetchMock);

let ask: typeof import("@/server/ai/ask");
let settings: typeof import("@/server/db/queries/settings");
let encryption: typeof import("@/server/lib/encryption");

function setKey(prefix: "ai_api_key" | "ai_openai_key", secret: string) {
  const e = encryption.encrypt(secret);
  settings.setGlobalSetting(`${prefix}_encrypted`, e.encrypted.toString("hex"));
  settings.setGlobalSetting(`${prefix}_iv`, e.iv.toString("hex"));
  settings.setGlobalSetting(`${prefix}_auth_tag`, e.authTag.toString("hex"));
}

beforeAll(async () => {
  settings = await import("@/server/db/queries/settings");
  encryption = await import("@/server/lib/encryption");
  ask = await import("@/server/ai/ask");
});

afterAll(() => {
  fetchMock.mockReset();
  for (const key of [
    "ai_provider",
    "ai_api_key_encrypted",
    "ai_openai_key_encrypted",
    "ai_ollama_url",
  ]) {
    settings.deleteGlobalSetting(key);
  }
});

describe("completeAI", () => {
  it("returns null when no provider is configured", async () => {
    await expect(ask.completeAI("s", "u")).resolves.toBeNull();
  });

  it("reads Ollama and surfaces a failure", async () => {
    settings.setGlobalSetting("ai_provider", "ollama");
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ message: { content: "  answer  " } }), { status: 200 }),
    );
    await expect(ask.completeAI("s", "u")).resolves.toBe("answer");

    fetchMock.mockResolvedValueOnce(new Response("no", { status: 500 }));
    await expect(ask.completeAI("s", "u")).rejects.toThrow("500");

    settings.setGlobalSetting("ai_ollama_url", "http://evil.example");
    await expect(ask.completeAI("s", "u")).resolves.toBeNull();
  });

  it("reads Claude only with a decryptable key and honours text and image content", async () => {
    settings.setGlobalSetting("ai_provider", "claude");
    await expect(ask.completeAI("s", "u")).resolves.toBeNull();

    setKey("ai_api_key", "sk-claude");
    anthropicCreate.mockResolvedValueOnce({ content: [{ type: "text", text: " claude " }] });
    await expect(ask.completeAI("s", "u", 50)).resolves.toBe("claude");
    expect(anthropicCreate).toHaveBeenCalledWith(
      expect.objectContaining({ max_tokens: 50, system: "s" }),
    );

    anthropicCreate.mockResolvedValueOnce({ content: [{ type: "tool_use" }] });
    await expect(
      ask.completeAI("s", "u", 50, { base64: "AA==", mediaType: "image/png" }),
    ).resolves.toBeNull();
  });

  it("reads OpenAI with and without an image", async () => {
    settings.setGlobalSetting("ai_provider", "openai");
    await expect(ask.completeAI("s", "u")).resolves.toBeNull();

    setKey("ai_openai_key", "sk-openai");
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ choices: [{ message: { content: " openai " } }] }), {
        status: 200,
      }),
    );
    await expect(ask.completeAI("s", "u")).resolves.toBe("openai");
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("api.openai.com"),
      expect.objectContaining({
        headers: expect.objectContaining({ Authorization: "Bearer sk-openai" }),
      }),
    );

    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ choices: [{ message: { content: "img" } }] }), { status: 200 }),
    );
    await expect(
      ask.completeAI("s", "u", 300, { base64: "AA==", mediaType: "image/jpeg" }),
    ).resolves.toBe("img");

    fetchMock.mockResolvedValueOnce(new Response("no", { status: 429 }));
    await expect(ask.completeAI("s", "u")).rejects.toThrow("429");
  });

  it("reports image support only for the two vision providers", () => {
    settings.setGlobalSetting("ai_provider", "claude");
    expect(ask.aiSupportsImages()).toBe(true);
    settings.setGlobalSetting("ai_provider", "openai");
    expect(ask.aiSupportsImages()).toBe(true);
    settings.setGlobalSetting("ai_provider", "ollama");
    expect(ask.aiSupportsImages()).toBe(false);
  });

  it("asks with the aggregated context", async () => {
    settings.setGlobalSetting("ai_provider", "ollama");
    settings.setGlobalSetting("ai_ollama_url", "http://127.0.0.1:11434");
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ message: { content: "ok" } }), { status: 200 }),
    );
    await expect(ask.askAI("why?", { total: 10 })).resolves.toBe("ok");
    const body = JSON.parse(String((fetchMock.mock.calls.at(-1)?.[1] as RequestInit).body));
    expect(body.messages[1].content).toContain('"total":10');
  });
});
