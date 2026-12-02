# ADR 0003: Tailscale Serve for an always-on home host

- Status: Accepted
- Date: 2026-12-01
- Owners: Penny maintainers

## Context

Penny is local-first and built on SQLite, local files, Chromium scrapers, an OTP bridge and an
in-process scheduler. A serverless host or a managed Postgres cannot run it as-is. Households still
want to reach the app from a phone while the personal computer is off, without opening a port and
without moving the database to a cloud provider.

ADR 0002 covers a named Cloudflare tunnel with Cloudflare Access for households that own a domain.
That leaves the domain-less case: an always-on box on a home network.

## Decision

Add a third remote mode, `proxy`, built on **Tailscale Serve**:

- Docker publishes Penny only on `127.0.0.1:41234`.
- Tailscale Serve terminates TLS inside the tailnet and proxies to the loopback port. Funnel is reset
  and refused.
- Serve injects `Tailscale-User-Login` and `Tailscale-Headers-Info`. Penny requires both on the
  configured remote host. The marker must be exactly `tailscale.com/s/serve-headers`; a missing marker
  is refused so a tagged node, a Funnel path or a direct request cannot spoof identity.
- The host must be a MagicDNS name ending in `.ts.net`. IPs (including `0.0.0.0`, loopback, private,
  link-local and `100.64.0.0/10`) are rejected.
- The allowed-user list is a lowercased ASCII email list, stored in `data/remote-access.json` or
  `PENNY_REMOTE_USERS`. The environment list overrides the file.
- `PENNY_REMOTE_ACCESS=off` is a true kill switch: it does not merge a saved host or user list.
- The app lock remains mandatory, and HSTS is emitted at runtime for the remote host.
- The disk must be LUKS-encrypted. The app lock keeps the data key wrapped, but it is not a substitute
  for disk encryption.

## Consequences

- No domain, no public port, no Cloudflare account and no cloud database are required.
- The identity boundary is Tailscale (tailnet membership and device/user identity); the local boundary
  is the app lock plus the allowlist.
- Tailscale sees connection metadata. WireGuard protects traffic and Serve terminates TLS on the
  server; Tailscale does not receive the database.
- A tagged client has no user identity and is refused. Household laptops/phones must sign in as
  users.
- Serve configuration must survive reboot; the install script enables `tailscaled` and the verifier
  checks Serve and Funnel status.
- The Tailscale plan, device limits and account-recovery policy are external dependencies. Document a
  fallback (a second admin or a new tailnet) at signup.
- Custom/non-`.ts.net` Tailscale domains are out of scope for this mode.
- A local process with the same OS privileges can still forge headers or read the database; that is
  outside the existing threat model.

## Rejected alternatives

- **Cloudflare named tunnel as the only path.** Rejected for households without a domain; kept as
  `named` for those who have one.
- **Tailscale Funnel.** Rejected: it exposes the app to the public internet and has no Serve identity
  marker.
- **Port forwarding / public reverse proxy with a password.** Rejected: no device identity, no
  lifecycle, one shared secret.
- **Vercel/Neon or another serverless/Postgres host.** Rejected: an architectural rewrite plus an
  always-on runner for Chromium, the scheduler and OTP.
- **Auto-unlock of the app lock with a secret on disk.** Rejected: it would make the app lock
  meaningless after a disk copy.
- **Storing the LUKS recovery key on the same disk.** Rejected: it defeats the encryption.
