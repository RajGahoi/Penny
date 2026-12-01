import "server-only";

import { redact } from "@/server/lib/redact";

/**
 * Shavve exposes a public MCP surface today, not a documented REST API. This client speaks JSON-RPC
 * 2.0 to that MCP endpoint with a personal key, and only ever calls the four read tools. If Shavve
 * publishes REST, it can replace this file behind the same adapter.
 */
export interface ShavveConfig {
  endpoint: string;
  apiToken: string;
}

export type ShavveTool = "get_net_worth" | "get_transactions" | "get_recurring" | "get_forecast";

const READ_TOOLS: readonly ShavveTool[] = [
  "get_net_worth",
  "get_transactions",
  "get_recurring",
  "get_forecast",
];

export class ShavveError extends Error {
  constructor(
    readonly code: "unauthorized" | "tool" | "unavailable" | "bad_response",
    message: string,
    readonly status?: number,
    readonly retryable = false,
  ) {
    super(message);
  }
}

type FetchFn = typeof fetch;

export class ShavveClient {
  private nextId = 1;

  constructor(
    private readonly config: ShavveConfig,
    private readonly fetchImpl: FetchFn = fetch,
  ) {
    if (!config.endpoint.trim() || !config.apiToken.trim())
      throw new ShavveError("unauthorized", "Shavve endpoint and personal key are required");
  }

  async listTools(): Promise<{ name: string; description?: string }[]> {
    const result = (await this.rpc("tools/list", {})) as {
      tools?: { name?: unknown; description?: unknown }[];
    };
    return (result.tools ?? [])
      .filter((tool) => typeof tool.name === "string")
      .map((tool) => ({
        name: String(tool.name),
        description: typeof tool.description === "string" ? tool.description : undefined,
      }));
  }

  async callTool<T = unknown>(tool: ShavveTool, args: Record<string, unknown> = {}): Promise<T> {
    if (!READ_TOOLS.includes(tool))
      throw new ShavveError(
        "tool",
        `Shavve tool ${tool} is not allowed; only read tools are enabled`,
      );
    const result = (await this.rpc("tools/call", { name: tool, arguments: args })) as {
      content?: { type?: string; text?: string }[];
      isError?: boolean;
    };
    if (result.isError) throw new ShavveError("tool", `Shavve tool ${tool} returned an error`);
    const text = result.content?.find((item) => item.type === "text")?.text;
    if (!text) return {} as T;
    try {
      return JSON.parse(text) as T;
    } catch {
      return { text } as T;
    }
  }

  netWorth<T = unknown>(): Promise<T> {
    return this.callTool<T>("get_net_worth");
  }

  transactions<T = unknown>(from: string, to: string): Promise<T> {
    return this.callTool<T>("get_transactions", { from, to });
  }

  recurring<T = unknown>(): Promise<T> {
    return this.callTool<T>("get_recurring");
  }

  forecast<T = unknown>(): Promise<T> {
    return this.callTool<T>("get_forecast");
  }

  private async rpc(method: string, params: Record<string, unknown>): Promise<unknown> {
    let response: Response;
    try {
      response = await this.fetchImpl(this.config.endpoint, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.config.apiToken}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({ jsonrpc: "2.0", id: this.nextId++, method, params }),
        signal: AbortSignal.timeout(30_000),
        cache: "no-store",
      });
    } catch (error) {
      throw new ShavveError(
        "unavailable",
        redact(error instanceof Error ? error.message : String(error)),
        undefined,
        true,
      );
    }
    const raw = await response.text();
    if (response.status === 401 || response.status === 403)
      throw new ShavveError(
        "unauthorized",
        `Shavve rejected the key (HTTP ${response.status})`,
        response.status,
      );
    if (!response.ok)
      throw new ShavveError(
        "unavailable",
        `Shavve request failed (HTTP ${response.status})`,
        response.status,
        response.status >= 500,
      );
    let payload: { result?: unknown; error?: { message?: string } };
    try {
      payload = JSON.parse(raw);
    } catch {
      throw new ShavveError("bad_response", "Shavve response was not JSON");
    }
    if (payload.error)
      throw new ShavveError(
        "bad_response",
        `Shavve MCP error: ${redact(payload.error.message ?? "unknown")}`,
      );
    return payload.result ?? {};
  }
}
