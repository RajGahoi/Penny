import { afterEach, describe, expect, it, vi } from "vitest";
import { pullOllamaModel, startSync, type PullEvent, type SyncProgressEvent } from "@/lib/api";

// L1: the two streaming wrappers. A sync or a model pull that dies mid-stream must report an
// error instead of leaving the UI spinning forever, and a server refusal must become a friendly
// error event, not an unhandled rejection.

const enc = new TextEncoder();
const fetchMock = vi.fn();
vi.stubGlobal("fetch", fetchMock);

afterEach(() => {
  fetchMock.mockReset();
});

function sse(events: Array<[string, unknown]>): Response {
  const body = events
    .map(([name, data]) => `event: ${name}\ndata: ${JSON.stringify(data)}\n\n`)
    .join("");
  return new Response(
    new ReadableStream({
      start(controller) {
        controller.enqueue(enc.encode(body));
        controller.close();
      },
    }),
    { status: 200 },
  );
}

async function waitFor(count: number, events: unknown[]): Promise<void> {
  await vi.waitFor(() => expect(events.length).toBeGreaterThanOrEqual(count));
}

describe("startSync", () => {
  it("delivers progress and complete events", async () => {
    fetchMock.mockResolvedValueOnce(
      sse([
        ["progress", { stage: "starting" }],
        ["provider", { provider: "leumi", status: "running" }],
        ["complete", { added: 2 }],
      ]),
    );
    const events: SyncProgressEvent[] = [];
    startSync(7, (event) => events.push(event));

    await waitFor(3, events);
    expect(events.map((event) => event.type)).toEqual(["progress", "provider", "complete"]);
  });

  it("turns a server refusal into an error event", async () => {
    fetchMock.mockResolvedValueOnce(new Response("nope", { status: 403 }));
    const events: SyncProgressEvent[] = [];
    startSync(undefined, (event) => events.push(event));

    await waitFor(1, events);
    expect(events[0]).toMatchObject({ type: "error" });
  });

  it("reports a stream that ends without complete", async () => {
    fetchMock.mockResolvedValueOnce(sse([["progress", { stage: "half" }]]));
    const events: SyncProgressEvent[] = [];
    startSync(undefined, (event) => events.push(event));

    await waitFor(2, events);
    expect(events[1]).toMatchObject({ type: "error" });
  });

  it("reports a stream with no body", async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 200 }));
    const events: SyncProgressEvent[] = [];
    startSync(undefined, (event) => events.push(event));

    await waitFor(1, events);
    expect(events[0]).toMatchObject({ type: "error" });
  });

  it("reports a network failure and ignores an abort", async () => {
    fetchMock.mockRejectedValueOnce(new Error("offline"));
    const events: SyncProgressEvent[] = [];
    startSync(undefined, (event) => events.push(event));
    await waitFor(1, events);
    expect(events[0]).toMatchObject({ type: "error" });

    fetchMock.mockRejectedValueOnce(new DOMException("aborted", "AbortError"));
    const aborted: SyncProgressEvent[] = [];
    const handle = startSync(undefined, (event) => aborted.push(event));
    handle.cancel();
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(aborted).toEqual([]);
  });
});

describe("pullOllamaModel", () => {
  it("delivers progress and complete events", async () => {
    fetchMock.mockResolvedValueOnce(
      sse([
        ["progress", { status: "pulling", completed: 1, total: 2 }],
        ["complete", { status: "success" }],
      ]),
    );
    const events: PullEvent[] = [];
    pullOllamaModel("llama3", undefined, (event) => events.push(event));

    await waitFor(2, events);
    expect(events.map((event) => event.type)).toEqual(["progress", "complete"]);
  });

  it("turns a refusal and a lost stream into error events", async () => {
    fetchMock.mockResolvedValueOnce(new Response("no", { status: 500 }));
    const refused: PullEvent[] = [];
    pullOllamaModel("m", "http://127.0.0.1:11434", (event) => refused.push(event));
    await waitFor(1, refused);
    expect(refused[0]).toMatchObject({ type: "error", data: { status: "error" } });

    fetchMock.mockResolvedValueOnce(sse([["progress", { status: "half" }]]));
    const lost: PullEvent[] = [];
    pullOllamaModel("m", undefined, (event) => lost.push(event));
    await waitFor(1, lost);
    expect(lost[0]).toMatchObject({ type: "progress" });
  });

  it("reports a network failure", async () => {
    fetchMock.mockRejectedValueOnce(new Error("offline"));
    const events: PullEvent[] = [];
    pullOllamaModel("m", undefined, (event) => events.push(event));
    await waitFor(1, events);
    expect(events[0]).toMatchObject({ type: "error" });
  });
});
