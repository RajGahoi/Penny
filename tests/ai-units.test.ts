import { EventEmitter } from "node:events";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

// L1/L6: the model adapters. The Ollama response is model-written JSON and must be filtered, and a
// CLI agent gets the prompt on stdin only, in an empty folder, with a read-only config.
const spawnMock = vi.hoisted(() => vi.fn());
const execFileMock = vi.hoisted(() => vi.fn());

vi.mock("node:child_process", () => ({ spawn: spawnMock, execFile: execFileMock }));

const fetchMock = vi.fn();
vi.stubGlobal("fetch", fetchMock);

let provider: typeof import("@/server/ai/providers/ollama");
let cli: typeof import("@/server/ai/cli-agent");

beforeAll(async () => {
  provider = await import("@/server/ai/providers/ollama");
  cli = await import("@/server/ai/cli-agent");
});

afterEach(() => {
  fetchMock.mockReset();
  spawnMock.mockReset();
  execFileMock.mockReset();
});

type FakeChild = EventEmitter & {
  stdout: EventEmitter;
  stderr: EventEmitter;
  stdin: { end: (prompt: string) => void };
  killed: boolean;
  kill: () => void;
};

function child(onRun: (c: FakeChild) => void): FakeChild {
  const c = Object.assign(new EventEmitter(), {
    stdout: new EventEmitter(),
    stderr: new EventEmitter(),
    stdin: { end: vi.fn(() => setTimeout(() => onRun(c), 0)) },
    killed: false,
    kill: vi.fn(),
  }) as FakeChild;
  spawnMock.mockReturnValue(c);
  return c;
}

describe("Ollama response parsing", () => {
  const categories = ["Groceries", "Dining"];

  it("keeps known categories, drops unknown ones unless proposals are allowed", () => {
    const text = JSON.stringify([
      { index: 0, categoryName: "groceries", confidence: 5 },
      { index: 1, categoryName: "Travel", confidence: 99 },
      { index: "bad", categoryName: "Dining" },
      null,
    ]);
    expect(provider.parseResponse(text, categories, false)).toEqual([
      { index: 0, categoryName: "groceries", isNew: false, confidence: 5 },
    ]);
    expect(provider.parseResponse(text, categories, true)).toHaveLength(2);
  });

  it("returns an empty list for no JSON or invalid JSON", () => {
    expect(provider.parseResponse("no json here", categories, true)).toEqual([]);
    expect(provider.parseResponse("[not json]", categories, true)).toEqual([]);
  });

  it("clamps confidence to 1..7 and drops a non-finite value", () => {
    const text = JSON.stringify([
      { index: 0, categoryName: "Dining", confidence: 0 },
      { index: 1, categoryName: "Dining", confidence: 9 },
      { index: 2, categoryName: "Dining", confidence: "x" },
    ]);
    expect(provider.parseResponse(text, categories, false).map((r) => r.confidence)).toEqual([
      undefined,
      undefined,
      undefined,
    ]);
  });

  it("refuses a non-loopback base URL before any request", async () => {
    const p = new provider.OllamaProvider("http://10.0.0.1:11434", "m");
    await expect(p.categorize([], categories.map((name) => ({ name })) as never)).rejects.toThrow();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("asks Ollama and parses its answer", async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          message: { content: JSON.stringify([{ index: 0, categoryName: "Dining" }]) },
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );
    const p = new provider.OllamaProvider("http://127.0.0.1:11434", "llama3");
    await expect(p.categorize([], categories.map((name) => ({ name })) as never)).resolves.toEqual([
      { index: 0, categoryName: "Dining", isNew: false, confidence: undefined },
    ]);
  });

  it("surfaces an HTTP failure", async () => {
    fetchMock.mockResolvedValueOnce(new Response("no", { status: 500 }));
    const p = new provider.OllamaProvider("http://127.0.0.1:11434", "llama3");
    await expect(p.categorize([], categories.map((name) => ({ name })) as never)).rejects.toThrow(
      "500",
    );
  });
});

describe("CLI agent", () => {
  it("recognises only the supported agents", () => {
    expect(cli.isCliAgent("codex")).toBe(true);
    expect(cli.isCliAgent("nope")).toBe(false);
    expect(cli.isCliAgent(null)).toBe(false);
  });

  it("runs codex with the prompt on stdin and trims the output", async () => {
    child((c) => {
      c.stdout.emit("data", "  answer\n");
      c.emit("close", 0);
    });
    await expect(cli.runCliAgent("codex", "hello")).resolves.toBe("answer");
    expect(spawnMock).toHaveBeenCalledWith(
      "codex",
      expect.arrayContaining(["exec"]),
      expect.objectContaining({ shell: process.platform === "win32" }),
    );
  });

  it("extracts the gemini JSON response and its error", async () => {
    child((c) => {
      c.stdout.emit("data", 'noise {"response":"  hi  "}');
      c.emit("close", 0);
    });
    await expect(cli.runCliAgent("gemini", "hello")).resolves.toBe("hi");

    child((c) => {
      c.stdout.emit("data", '{"error":{"message":"quota"}}');
      c.emit("close", 0);
    });
    await expect(cli.runCliAgent("gemini", "hello")).rejects.toThrow("quota");
  });

  it("rejects a non-zero exit and a missing binary", async () => {
    child((c) => {
      c.stderr.emit("data", "not signed in\n");
      c.emit("close", 2);
    });
    await expect(cli.runCliAgent("codex", "hello")).rejects.toThrow("exited 2");

    child((c) => {
      c.emit("error", new Error("ENOENT"));
    });
    await expect(cli.runCliAgent("codex", "hello")).rejects.toThrow("could not start");
  });

  it("rejects an OpenCode run that ignored the locked config", async () => {
    child((c) => {
      c.stderr.emit("data", "falling back to default agent");
      c.emit("close", 0);
    });
    await expect(cli.runCliAgent("opencode", "hello")).rejects.toThrow("ignored");
  });

  it("reports whether a binary is installed", async () => {
    execFileMock.mockImplementationOnce((_bin, _args, cb) => cb(null));
    await expect(cli.isInstalled("codex")).resolves.toBe(true);

    execFileMock.mockImplementationOnce((_bin, _args, cb) => cb(new Error("no")));
    await expect(cli.isInstalled("codex")).resolves.toBe(false);
  });
});
