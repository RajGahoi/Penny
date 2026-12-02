#!/usr/bin/env bash
# Publish the local Penny port to the tailnet with Tailscale Serve (HTTPS, tailnet only).
# Funnel is reset and refused: a public tunnel must never front a finance app.
#
#   sudo bash scripts/self-host/tailscale-serve.sh [--port 41234] [--host name.ts.net]
#     [--auth-key-file /root/ts-authkey]
set -euo pipefail

PORT=41234
HOST=""
AUTH_KEY_FILE=""

die() {
  echo "ERROR: $*" >&2
  exit 1
}

while [ $# -gt 0 ]; do
  case "$1" in
    --port) PORT="${2:?--port needs a number}"; shift 2 ;;
    --host) HOST="${2:?--host needs a name}"; shift 2 ;;
    --auth-key-file) AUTH_KEY_FILE="${2:?--auth-key-file needs a path}"; shift 2 ;;
    *) die "Unknown option: $1" ;;
  esac
done

[ "$(id -u)" -eq 0 ] || die "Run with sudo."
command -v tailscale >/dev/null 2>&1 || die "Tailscale is not installed."
systemctl enable --now tailscaled >/dev/null 2>&1 || true

if ! tailscale status >/dev/null 2>&1; then
  if [ -n "$AUTH_KEY_FILE" ]; then
    [ -r "$AUTH_KEY_FILE" ] || die "Cannot read $AUTH_KEY_FILE"
    tailscale up --auth-key "file:${AUTH_KEY_FILE}" --ssh=false
  else
    tailscale up --ssh=false
  fi
fi

# Remove any previous Serve/Funnel mapping, then serve loopback only. There is no single
# "serve --off" or "funnel off": reset is the documented way to clear a mapping.
tailscale serve reset >/dev/null 2>&1 || true
tailscale funnel reset >/dev/null 2>&1 || true
tailscale serve --bg "$PORT"

if tailscale funnel status 2>/dev/null | grep -qi 'https://'; then
  die "Funnel is still active. Run 'tailscale funnel reset' and check the admin console."
fi

if [ -z "$HOST" ]; then
  HOST="$(tailscale status --json | sed -n 's/.*"DNSName": *"\([^"]*\)".*/\1/p' | head -n 1)"
fi
[ -n "$HOST" ] || die "Could not read the Tailscale DNS name; pass --host <name>.ts.net."
HOST="$(printf '%s' "$HOST" | sed 's#^https\?://##' | tr '[:upper:]' '[:lower:]' | sed 's/\.$//' | cut -d/ -f1 | cut -d: -f1)"
case "$HOST" in *.ts.net) ;; *) die "The host must end in .ts.net (MagicDNS)." ;; esac

systemctl is-enabled tailscaled >/dev/null 2>&1 || die "tailscaled is not enabled; Serve will not survive a reboot."

echo "Tailscale Serve is on: https://${HOST}"
tailscale serve status
cat <<EOF

Check from a phone in the tailnet:
  - open https://${HOST}; you should see the Penny app lock
  - a Tailscale user not in PENNY_REMOTE_USERS must get 403
  - a request without Tailscale-Headers-Info must get 403

If Penny answers remote_proxy_marker_missing, update Tailscale: Serve must inject
Tailscale-Headers-Info (documented in 2026). Do not bypass the check.
EOF
