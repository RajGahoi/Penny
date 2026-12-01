import { describe, expect, it } from "vitest";
import { ShavveClient, ShavveError } from "@/server/shavve/client";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

function mock(handler: (url: string, init?: RequestInit) => Response) {
  const calls: { url: string; init?: RequestInit }[] = [];
  const fn = async (input: RequestInfo | URL, init?: RequestInit) => {
    calls.push({ url: String(input), init });
    return handler(String(input), init);
  };
  return { fn: fn as typeof fetch, calls };
}

describe("Shavve MCP client", () => {
  it("lists tools and calls only whitelisted read tools", async () => {
    const { fn, calls } = mock((_url, init) => {
      const request = JSON.parse(String(init?.body)) as { method: string; params: unknown };
      if (request.method === "tools/list")
        return json({ jsonrpc: "2.0", id: 1, result: { tools: [{ name: "get_net_worth" }] } });
      return json({
        jsonrpc: "2.0",
        id: 2,
        result: { content: [{ type: "text", text: JSON.stringify({ netWorth: 1000 }) }] },
      });
    });
    const client = new ShavveClient({ endpoint: "https://mcp.shavve.test", apiToken: "key" }, fn);
    await expect(client.listTools()).resolves.toEqual([
      { name: "get_net_worth", description: undefined },
    ]);
    await expect(client.netWorth()).resolves.toEqual({ netWorth: 1000 });
    expect(calls[0].init?.headers).toMatchObject({ Authorization: "Bearer key" });
  });

  it("refuses a tool outside the read-only set", async () => {
    const client = new ShavveClient(
      { endpoint: "https://mcp.shavve.test", apiToken: "key" },
      mock(() => json({})).fn,
    );
    await expect(client.callTool("delete_everything" as never, {})).rejects.toMatchObject({
      code: "tool",
    });
  });

  it("maps auth and MCP errors", async () => {
    const auth = new ShavveClient(
      { endpoint: "https://mcp.shavve.test", apiToken: "key" },
      mock(() => json({ error: "no" }, 401)).fn,
    );
    await expect(auth.netWorth()).rejects.toMatchObject({ code: "unauthorized" });

    const tool = new ShavveClient(
      { endpoint: "https://mcp.shavve.test", apiToken: "key" },
      mock(() => json({ jsonrpc: "2.0", id: 1, result: { isError: true } })).fn,
    );
    await expect(tool.netWorth()).rejects.toMatchObject({ code: "tool" });
  });

  it("falls back to text and maps transport/server errors", async () => {
    const textClient = new ShavveClient(
      { endpoint: "https://mcp.shavve.test", apiToken: "key" },
      mock(() =>
        json({ jsonrpc: "2.0", id: 1, result: { content: [{ type: "text", text: "plain" }] } }),
      ).fn,
    );
    await expect(textClient.netWorth()).resolves.toEqual({ text: "plain" });
    const empty = new ShavveClient(
      { endpoint: "https://mcp.shavve.test", apiToken: "key" },
      mock(() => json({ jsonrpc: "2.0", id: 1, result: {} })).fn,
    );
    await expect(empty.netWorth()).resolves.toEqual({});
    const server = new ShavveClient(
      { endpoint: "https://mcp.shavve.test", apiToken: "key" },
      mock(() => json({ error: "down" }, 500)).fn,
    );
    await expect(server.netWorth()).rejects.toMatchObject({ code: "unavailable" });
    const offline = new ShavveClient(
      { endpoint: "https://mcp.shavve.test", apiToken: "key" },
      (async () => {
        throw new Error("offline");
      }) as typeof fetch,
    );
    await expect(offline.netWorth()).rejects.toMatchObject({ code: "unavailable" });
    const bad = new ShavveClient(
      { endpoint: "https://mcp.shavve.test", apiToken: "key" },
      mock(() => new Response("not json")).fn,
    );
    await expect(bad.listTools()).rejects.toMatchObject({ code: "bad_response" });
  });

  it("fails closed without configuration", () => {
    expect(() => new ShavveClient({ endpoint: "", apiToken: "" })).toThrow(ShavveError);
  });
});
