# Security review checklist

Use for any change to `src/proxy.ts`, auth, backup, import, remote access, AI prompts, file
handling or a new dependency.

- [ ] The change is in the authz manifest and the generated matrix is green.
- [ ] New input is validated at the boundary and has a fuzz or negative test.
- [ ] New output cannot carry a credential field (`tests/response-contract.test.ts`).
- [ ] A new URL is checked against SSRF (loopback, metadata, redirects, userinfo).
- [ ] A new file path is checked against traversal (`restorePathFor` pattern).
- [ ] A new secret is redacted from logs, audit rows and AI prompts.
- [ ] A new privileged action writes an audit row with actor, action, workspace and time.
- [ ] Rate limits exist for login, PIN, passkey, quick-add and MCP.
- [ ] Cookies keep HttpOnly, SameSite and Secure-behind-proxy semantics.
- [ ] A new dependency is exact, reviewed in the lockfile and reflected in the allowlist if it is
      part of the sensitive stack.
- [ ] A regression test reproduces the fixed issue.
- [ ] `docs/qa/asvs-l2.md` names the requirement this change satisfies.
