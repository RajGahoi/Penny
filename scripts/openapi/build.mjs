import {
  OpenApiGeneratorV31,
  OpenAPIRegistry,
  extendZodWithOpenApi,
} from "@asteasolutions/zod-to-openapi";
import { z } from "zod";

extendZodWithOpenApi(z);

const METHODS = ["get", "post", "put", "patch", "delete"];

const ErrorSchema = z
  .object({
    error: z.string(),
    code: z.string().optional(),
    details: z.unknown().optional(),
    requestId: z.string().optional(),
  })
  .openapi("ApiError");

function componentsFor() {
  const registry = new OpenAPIRegistry();
  registry.register("ApiError", ErrorSchema);
  const generator = new OpenApiGeneratorV31(registry.definitions);
  return generator.generateComponents().components;
}

function pathOf(apiPath) {
  return apiPath.replace(/\[([^\]]+)\]/g, "{$1}");
}

function pathParameters(apiPath) {
  return [...apiPath.matchAll(/\[([^\]]+)\]/g)].map((match) => ({
    name: match[1],
    in: "path",
    required: true,
    schema: { type: "string" },
  }));
}

function securityFor(roles) {
  if (roles.includes("anon")) return [];
  if (roles.includes("device")) return [{ deviceToken: [] }];
  return [{ cookieAuth: [], workspaceHeader: [] }];
}

const ERROR_RESPONSES = {
  Error400: "Invalid request",
  Error401: "Sign-in or unlock required",
  Error403: "Forbidden",
  Error404: "Not found",
  Error413: "Request body over the limit",
  Error429: "Rate limited",
  Error500: "Unexpected failure",
};

function responseRef(name) {
  return { $ref: `#/components/responses/${name}` };
}

function operation(apiPath, method, policy, roles) {
  const mutating = method !== "get";
  const responses = {
    200: responseRef("Ok"),
    400: responseRef("Error400"),
    401: responseRef("Error401"),
    403: responseRef("Error403"),
    500: responseRef("Error500"),
  };
  if (mutating) responses[413] = responseRef("Error413");
  if (policy.rateLimit) responses[429] = responseRef("Error429");
  if (apiPath.includes("[")) responses[404] = responseRef("Error404");

  const op = {
    tags: [apiPath.split("/")[2] ?? "api"],
    operationId: `${method}_${apiPath.replace(/^\/api\/?/, "").replace(/[[\]/]+/g, "_") || "root"}`,
    summary: `${method.toUpperCase()} ${apiPath}`,
    security: securityFor(roles),
    parameters: [
      ...pathParameters(apiPath),
      ...(policy.workspaceScoped
        ? [
            {
              name: "x-workspace-id",
              in: "header",
              required: false,
              schema: { type: "integer" },
              description: "Workspace the request acts on; defaults to the user's first workspace.",
            },
          ]
        : []),
    ],
    responses,
    "x-penny-policy": {
      roles,
      workspaceScoped: policy.workspaceScoped,
      bodyLimitBytes: policy.bodyLimitBytes,
      rateLimit: policy.rateLimit,
    },
  };

  if (mutating) {
    const contentType = policy.requestBodyContentType ?? "application/json";
    const schema =
      contentType === "multipart/form-data"
        ? {
            type: "object",
            required: ["file"],
            properties: { file: { type: "string", format: "binary" } },
          }
        : { type: "object", additionalProperties: true };
    op.requestBody = {
      required: method !== "delete",
      content: { [contentType]: { schema } },
    };
  }
  return op;
}

export function buildOpenApi(policies) {
  const paths = {};
  for (const apiPath of Object.keys(policies).sort()) {
    const policy = policies[apiPath];
    const entry = {};
    for (const method of METHODS) {
      if (!policy.methods.includes(method.toUpperCase())) continue;
      entry[method] = operation(apiPath, method, policy, policy.roles[method.toUpperCase()] ?? []);
    }
    paths[pathOf(apiPath)] = entry;
  }

  return {
    openapi: "3.0.3",
    info: {
      title: "Penny local API",
      version: "1",
      description:
        "Surface of the local-first Penny API. Every path comes from tests/fixtures/route-policy.ts, the same table the authorization matrix runs.",
    },
    servers: [{ url: "http://127.0.0.1:3000" }],
    tags: [{ name: "api", description: "Penny routes" }],
    components: {
      ...componentsFor(),
      responses: {
        Ok: {
          description: "The route response",
          content: {
            "application/json": { schema: { type: "object", additionalProperties: true } },
          },
        },
        ...Object.fromEntries(
          Object.entries(ERROR_RESPONSES).map(([name, description]) => [
            name,
            {
              description,
              content: {
                "application/json": {
                  schema: { $ref: "#/components/schemas/ApiError" },
                },
              },
            },
          ]),
        ),
      },
      securitySchemes: {
        cookieAuth: {
          type: "apiKey",
          in: "cookie",
          name: "penny-user",
          description: "Session cookie issued by POST /api/access.",
        },
        workspaceHeader: {
          type: "apiKey",
          in: "header",
          name: "x-workspace-id",
          description:
            "Workspace header; the proxy rejects a workspace the user is not a member of.",
        },
        deviceToken: {
          type: "http",
          scheme: "bearer",
          description: "Quick-add device token; the token decides the workspace.",
        },
        mcpToken: {
          type: "apiKey",
          in: "header",
          name: "x-penny-mcp-token",
          description: "Local MCP read token, limited to the documented read paths.",
        },
      },
    },
    paths,
  };
}
