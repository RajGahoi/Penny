# Remote access

Penny is local-first. Remote access lets a phone or laptop reach the same local app without exposing the database or the key file to the public internet. There are two supported ways to do that:

- **Tailscale Serve (`proxy` mode)** for an always-on home server. No domain, no public port, no cloud database. See [self-host-remote.md](self-host-remote.md) for the full install.
- **Cloudflare named tunnel with Cloudflare Access (`named` mode)** for households that already own a domain.

Remote access is off by default. It cannot be enabled while the app lock is off.

## Modes

### Tailscale Serve, private tailnet (recommended for an always-on home host)

1. Install Tailscale on the Linux machine that runs Penny and run `tailscale up`.
2. Keep Penny published only on `127.0.0.1:41234` (the Docker Compose default).
3. Run `tailscale serve --bg 41234` (or `scripts/self-host/tailscale-serve.sh`). Serve listens on HTTPS inside the tailnet and proxies to the loopback port.
4. In Penny, open Settings, Privacy, Remote access. Choose "Private network (Tailscale Serve)", enter the MagicDNS host (`something.tailnet-name.ts.net`), and list the allowed logins (`you@example.com,partner@example.com`), then save.
5. Confirm the app lock is on and test from a phone that is in the tailnet.

On the remote host, Penny requires both headers Tailscale Serve injects:

- `Tailscale-User-Login`: the authenticated Tailscale identity.
- `Tailscale-Headers-Info`: must equal `tailscale.com/s/serve-headers`.

The proxy refuses a remote request with a missing marker (`remote_proxy_marker_missing`), a missing or non-ASCII identity, or an identity outside the allowlist. Tailscale Serve strips client-supplied copies of these headers; a tagged node, a Funnel connection or a direct request cannot fake them.

**Serve only.** Funnel publishes to the public internet and is reset and refused. Do not enable it for Penny.

### Named tunnel with Cloudflare Access

1. Install `cloudflared` on the machine that runs Penny.
2. Authenticate `cloudflared` with the Cloudflare account that owns the domain.
3. Create a named tunnel and route a hostname to the local Penny port.
4. Create a Cloudflare Access application for that hostname. Add an allow policy for the household identities.
5. Copy the Access **team domain** and the application **AUD** tag.
6. In Penny, open Settings, Privacy, Remote access. Choose "Named tunnel with Cloudflare Access", enter the hostname, team domain and AUD, then save.
7. Confirm the app lock is on and test from a device outside the home.

Penny verifies the `Cf-Access-Jwt-Assertion` header against the Access JWKS. It checks the signature, issuer, audience and expiry. The JWKS is cached for an hour and refreshed in the background. If the cache is unavailable, remote requests fail closed.

### Quick tunnel (development only)

A quick tunnel gives a random public hostname and has no identity provider. It is suitable only for a short development session.

- The app lock must be on.
- Set `PENNY_REMOTE_QUICK_ACK=1`.
- Set `PENNY_REMOTE_HOST` to the hostname you expect, or save it in the settings card.
- Do not leave a quick tunnel running.

## Configuration file

Settings are stored in `data/remote-access.json` with owner-only permissions:

```json
{
  "version": 1,
  "mode": "proxy",
  "host": "penny.tailnet-name.ts.net",
  "teamDomain": null,
  "aud": null,
  "users": ["owner@example.com", "partner@example.com"],
  "updatedAt": "2026-12-01T09:00:00.000Z"
}
```

Environment variables override the file:

- `PENNY_REMOTE_ACCESS=off|quick|named|proxy`
- `PENNY_REMOTE_HOST`
- `PENNY_REMOTE_USERS` (comma- or space-separated; overrides the file list even when the mode comes from the file)
- `PENNY_CF_ACCESS_TEAM_DOMAIN`
- `PENNY_CF_ACCESS_AUD`
- `PENNY_REMOTE_QUICK_ACK=1`

When `PENNY_REMOTE_ACCESS=off`, Penny does **not** merge the saved host or users: the effective configuration is `{mode: "off", host: null, users: []}`. A kill switch must not leave a host in the allowlist.

In `proxy` mode the host must end in `.ts.net`. IP addresses (`0.0.0.0`, `100.64.0.0/10`, loopback, private and link-local ranges) are rejected. Users are plain ASCII email addresses, lowercased, de-duplicated, at most 20.

Saving `proxy` without a host or users returns 400 (`host_required`, `users_required`). A running install with an empty allowlist returns 503 (`remote_proxy_unconfigured`) to a request on the configured remote host.

The settings card shows when the environment manages the configuration.

## Request flow

1. Tailscale Serve (or Cloudflare) terminates TLS.
2. The request arrives on `127.0.0.1:41234` with the `Host` header of the remote name.
3. Penny's proxy checks the Host header against localhost, explicitly allowed hosts and the configured remote host.
4. If the request is for the remote host, the proxy requires the app lock and checks the mode:
   - `proxy`: the Serve marker and the Tailscale login allowlist.
   - `named`: the Cloudflare Access JWT.
   - `quick`: the explicit acknowledgement.
5. The existing app-lock session gate runs.
6. The route runs with the normal workspace and role checks.

For a remote host Penny sends `Strict-Transport-Security` from `src/proxy.ts` at runtime. `next.config.ts` computes HSTS at build time, which is not reliable for a proxy-mode install that gets its host after the image was built.

## Operational checks

- `GET /api/remote-access` returns the mode, host, users, lock state, identity provider and whether access is configured.
- `PUT /api/remote-access` saves the configuration; it refuses when the lock is off or a required field is missing.
- `DELETE /api/remote-access` removes the file and turns remote access off.
- `/api/diagnostics` includes `features.remoteAccess` with the mode, host and whether access is configured.
- `scripts/self-host/verify.sh` reads `.env`/`data/remote-access.json`, checks Tailscale and Docker, and never calls a locked API.

## Docker

The included `docker-compose.yml` has a `cloudflared` service behind the `remote` profile. It connects to the `penny` service over the Compose network.

```bash
# Create the tunnel in Cloudflare, then:
echo 'CLOUDFLARE_TUNNEL_TOKEN=your-token' >> .env
echo 'PENNY_REMOTE_ACCESS=named' >> .env
echo 'PENNY_REMOTE_HOST=penny.example.com' >> .env
echo 'PENNY_CF_ACCESS_TEAM_DOMAIN=yourteam.cloudflareaccess.com' >> .env
echo 'PENNY_CF_ACCESS_AUD=your-audience-tag' >> .env
docker compose --profile remote up -d
```

For a Tailscale self-host install, use the overlay instead:

```bash
docker compose -f docker-compose.yml -f deploy/self-host/compose.yml up -d
```

The token is read by the connector, not by Penny. Keep `.env` out of version control.

## Recovery

- Lost access: disable the tunnel at Cloudflare or run `tailscale serve reset`. Delete `data/remote-access.json` on the machine.
- Lost the app-lock passphrase: use the recovery code or restore from a backup. Remote access cannot bypass the lock.
- Suspected leak: turn remote access off, rotate the Access policy or revoke the Tailscale device, and review `data/logs`.
- The tunnel token and the Tailscale auth key are secrets. Do not commit them, paste them into an issue or store them in the repository.

### Full rollback

`PENNY_REMOTE_ACCESS=off` alone is not enough if a saved file could re-add the host. Do all of this:

```bash
# set PENNY_REMOTE_ACCESS=off in .env, then:
docker exec penny rm -f /data/remote-access.json   # Docker install
# source install: rm -f data/remote-access.json
sudo tailscale serve reset
sudo tailscale funnel reset
docker compose -f docker-compose.yml -f deploy/self-host/compose.yml up -d
```

Verify with `ss -ltnp` and `tailscale serve status` that nothing is published.

## Threat model

- A forged Host header from a hostile website fails the host guard.
- A direct request to the public hostname fails without a valid Access token.
- A stale JWKS cache fails closed instead of accepting an unverified token.
- A tagged Tailscale node, Funnel or a direct request has no Serve marker and is refused.
- Tailscale headers are deleted before a route sees a request on any host other than the configured remote host.
- A stolen Access session still needs the app-lock session.
- A stolen database file is plaintext unless the disk is encrypted; the app lock keeps the key wrapped while locked, but it is not a substitute for LUKS. Cloudflare can see request metadata and, because it terminates TLS, the request content in transit. It does not receive the database or the key.
- Tailscale sees connection metadata; WireGuard encrypts traffic, and Serve terminates TLS on the server.
