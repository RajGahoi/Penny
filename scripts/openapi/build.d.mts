export interface RoutePolicyLike {
  methods: readonly string[];
  roles: Readonly<Record<string, readonly string[]>>;
  workspaceScoped: boolean;
  bodyLimitBytes: number | null;
  rateLimit: { limit: number; windowMs: number } | null;
}

export function buildOpenApi(policies: Readonly<Record<string, RoutePolicyLike>>): unknown;
