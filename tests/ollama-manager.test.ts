import { EventEmitter } from "node:events";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

// L1: the local model manager. It talks to an arbitrary URL and can spawn a process, so every
// branch (unreachable, refused, malformed stream, missing binary) must return a value instead of
// hanging or leaking a child process.
const spawnMock = vi.hoisted(() => vi.fn());

vi.mock("child_process", () => ({ spawn: spawnMock }));

const fetchMock = vi.fn();
vi.stubGlobal("fetch", fetchMock);

let manager: typeof import("@/server/ai/ollama-manager");

beforeAll(async () => {
  manager = await import("@/server/ai/ollama-manager");
});

afterEach(() => {
  fetchMock.mockReset();
  spawnMock.mockReset();
  globalThis._ollamaProcess = undefined;
});

function fakeChild() {
  const child = Object.assign(new EventEmitter(), {
    stdout: new EventEmitter(),
    stderr: new EventEmitter(),
    killed: false,
    kill: vi.fn(),
  });
  spawnMock.mockReturnValue(child);
  return child;
}

function tags(models: string[] = []) {
  return new Response(JSON.stringify({ models: models.map((name) => ({ name })) }), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}

describe("listOllamaModels", () => {
  it("returns names, and an empty list for a bad URL, a refusal or a network error", async () => {
    fetchMock.mockResolvedValueOnce(tags(["llama3", "qwen"]));
    expect(await manager.listOllamaModels("http://127.0.0.1:11434")).toEqual(["llama3", "qwen"]);

    expect(await manager.listOllamaModels("http://evil.example")).toEqual([]);

    fetchMock.mockResolvedValueOnce(new Response("no", { status: 500 }));
    expect(await manager.listOllamaModels("http://127.0.0.1:11434")).toEqual([]);

    fetchMock.mockRejectedValueOnce(new Error("offline"));
    expect(await manager.listOllamaModels("http://127.0.0.1:11434")).toEqual([]);
  });
});

describe("pullOllamaModel", () => {
  it("yields each JSON line and ignores malformed ones", async () => {
    const body = [
      '{"status":"pulling","completed":1,"total":2}',
      "not json",
      '{"status":"success"}',
      "",
    ].join("\n");
    fetchMock.mockResolvedValueOnce(
      new Response(
        new ReadableStream({
          start(controller) {
            controller.enqueue(new TextEncoder().encode(body));
            controller.close();
          },
        }),
        { status: 200 },
      ),
    );

    const events = [];
    for await (const event of manager.pullOllamaModel("http://127.0.0.1:11434", "m")) {
      events.push(event.status);
    }
    expect(events).toEqual(["pulling", "success"]);
  });

  it("refuses a non-loopback URL and an error response", async () => {
    await expect(async () => {
      for await (const _ of manager.pullOllamaModel("http://10.0.0.1:11434", "m")) void _;
    }).rejects.toThrow();

    fetchMock.mockResolvedValueOnce(new Response("no", { status: 500 }));
    await expect(async () => {
      for await (const _ of manager.pullOllamaModel("http://127.0.0.1:11434", "m")) void _;
    }).rejects.toThrow("Ollama pull failed");
  });
});

describe("ensureOllamaRunning", () => {
  it("returns the URL error for a forbidden URL", async () => {
    expect(await manager.ensureOllamaRunning("http://evil.example")).toMatchObject({ ok: false });
  });

  it("reports ok when the server already answers", async () => {
    fetchMock.mockResolvedValueOnce(tags());
    expect(await manager.ensureOllamaRunning("http://127.0.0.1:11434")).toEqual({ ok: true });
  });

  it("spawns the binary and reports ok once it answers", async () => {
    fetchMock
      .mockResolvedValueOnce(new Response("no", { status: 500 }))
      .mockResolvedValueOnce(tags());
    fakeChild();

    expect(await manager.ensureOllamaRunning("http://127.0.0.1:11434")).toMatchObject({
      ok: true,
      spawned: true,
    });
    expect(spawnMock).toHaveBeenCalled();
  });

  it("explains a missing binary", async () => {
    fetchMock.mockResolvedValue(new Response("no", { status: 500 }));
    const missing = fakeChild();
    setTimeout(() => {
      const error = Object.assign(new Error("not found"), { code: "ENOENT" });
      missing.emit("error", error);
    }, 0);
    expect(await manager.ensureOllamaRunning("http://127.0.0.1:11434")).toMatchObject({
      ok: false,
      error: expect.stringContaining("not installed"),
    });
  });
});
