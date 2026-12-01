# New route checklist

- [ ] `src/app/api/<path>/route.ts` exports `METHOD = handle(...)` only.
- [ ] The path, methods, per-method roles, workspace scoping, body limit and rate limit are in
      `tests/fixtures/route-policy.ts`.
- [ ] `tests/route-manifest.test.ts` and `tests/security/authz.test.ts` pass.
- [ ] `npm run docs:openapi` updated `docs/api/openapi.json`.
- [ ] A focused test with real SQLite covers success and the main 4xx.
- [ ] Malformed body and id cases answer 4xx, never 5xx (`api-contract`, `api-boundaries`).
- [ ] A workspace-scoped route rejects a foreign `x-workspace-id` with 403.
- [ ] A mutation requires an editor (or admin) and is audited when privileged.
- [ ] Sensitive fields never appear in the response.
- [ ] If the route leaves the machine, add it to the contract `SKIP` list with a reason.
