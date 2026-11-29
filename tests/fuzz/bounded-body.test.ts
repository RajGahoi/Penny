import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { assertBodySize, readBoundedBytes, readBoundedJson } from "@/server/lib/import/request";
import { fuzzOptions } from "./support";

// L3 fuzz: the import body reader must bound actual bytes, not trust Content-Length. A chunked
// stream, a header that lies low, or an aborted upload may never buffer an unbounded body.

type StreamRequestInit = RequestInit & { duplex: "half" };

function streamOf(chunks: Uint8Array[]): ReadableStream<Uint8Array> {
  return new ReadableStream({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(chunk);
      controller.close();
    },
  });
}

function requestWithStream(chunks: Uint8Array[], headers: Record<string, string> = {}): Request {
  const init: StreamRequestInit = {
    method: "POST",
    headers,
    body: streamOf(chunks),
    duplex: "half",
  };
  return new Request("http://localhost/api/import", init);
}

describe("readBoundedBytes", () => {
  it("returns exactly the concatenated chunks and counts bytes itself", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(fc.uint8Array({ maxLength: 64 }), { maxLength: 20 }),
        async (chunks) => {
          const bytes = await readBoundedBytes(requestWithStream(chunks), 100_000);
          const expected = chunks.reduce((sum, c) => sum + c.length, 0);
          expect(bytes.length).toBe(expected);
          expect(Buffer.from(bytes).toString("hex")).toBe(
            Buffer.concat(chunks.map((c) => Buffer.from(c))).toString("hex"),
          );
        },
      ),
      { ...fuzzOptions, numRuns: Math.min(fuzzOptions.numRuns, 20) },
    );
  });

  it("stops a chunked body that crosses the cap even without Content-Length", async () => {
    await expect(
      readBoundedBytes(
        requestWithStream([new Uint8Array(40), new Uint8Array(40), new Uint8Array(40)]),
        50,
      ),
    ).rejects.toMatchObject({ status: 413 });
  });

  it("rejects a Content-Length over the cap before reading anything", () => {
    const request = new Request("http://localhost/api/import", {
      method: "POST",
      headers: { "content-length": String(10 * 1024 * 1024) },
      body: "small",
    });
    expect(() => assertBodySize(request, 1024)).toThrow(/too large/i);
  });

  it("does not trust a small Content-Length when the actual body is larger", async () => {
    await expect(
      readBoundedBytes(requestWithStream([new Uint8Array(80)], { "content-length": "4" }), 32),
    ).rejects.toMatchObject({ status: 413 });
  });

  it("rejects an aborted stream instead of hanging", async () => {
    const request = new Request("http://localhost/api/import", {
      method: "POST",
      body: new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(new TextEncoder().encode("half"));
          controller.error(new Error("client aborted"));
        },
      }),
      duplex: "half",
    } as StreamRequestInit);

    await expect(readBoundedBytes(request, 1024)).rejects.toThrow("client aborted");
  });
});

describe("readBoundedJson", () => {
  it("parses or answers bad_json for arbitrary JSON bodies without a 500", async () => {
    await fc.assert(
      fc.asyncProperty(fc.json({ maxDepth: 4 }), async (json) => {
        const request = new Request("http://localhost/api/import", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: json,
        });
        try {
          expect(await readBoundedJson(request, 100_000)).toBeDefined();
        } catch (error) {
          expect(error).toMatchObject({ status: 400 });
        }
      }),
      { ...fuzzOptions, numRuns: Math.min(fuzzOptions.numRuns, 30) },
    );
  });
});
