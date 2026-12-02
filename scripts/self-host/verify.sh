#!/usr/bin/env bash
# Read-only health check for an always-on self-host install. Never changes data.
# Returns non-zero with a message per failed check; systemd runs it daily.
set -uo pipefail

PENNY_DIR="${PENNY_DIR:-/opt/penny}"
PORT="${PENNY_PORT:-41234}"
ENV_FILE="$PENNY_DIR/.env"
BACKUP_DIR="${PENNY_HOST_BACKUP_DIR:-$PENNY_DIR/backups}"
MAX_BACKUP_AGE_HOURS="${PENNY_MAX_BACKUP_AGE_HOURS:-30}"
failures=0

pass() { echo "ok   $*"; }
fail() {
  echo "FAIL $*"
  failures=$((failures + 1))
}
skip() { echo "skip $*"; }

env_value() {
  [ -r "$ENV_FILE" ] || return 0
  sed -n "s/^$1=//p" "$ENV_FILE" | tail -n 1
}

health="$(curl -fsS --max-time 5 "http://127.0.0.1:${PORT}/api/health/ready" 2>/dev/null || true)"
if printf '%s' "$health" | grep -qiE '"(status|ok)"[[:space:]]*:[[:space:]]*(true|"ok"|"ready")'; then
  pass "health/ready answers"
else
  fail "health/ready did not answer on 127.0.0.1:${PORT}"
fi

if docker exec penny test -f /data/.app-lock.json >/dev/null 2>&1; then
  pass "app lock file exists"
else
  fail "data/.app-lock.json is missing; remote access must refuse every request"
fi

mode="$(env_value PENNY_REMOTE_ACCESS)"
host="$(env_value PENNY_REMOTE_HOST)"
users="$(env_value PENNY_REMOTE_USERS)"
[ "$mode" = "proxy" ] && pass "remote mode is proxy" || fail "PENNY_REMOTE_ACCESS is '${mode:-unset}', expected proxy"
case "$host" in *.ts.net) pass "remote host is a .ts.net name" ;; *) fail "PENNY_REMOTE_HOST is '${host:-unset}', expected *.ts.net" ;; esac
[ -n "$users" ] && pass "allowlist is non-empty" || fail "PENNY_REMOTE_USERS is empty"

if tailscale status >/dev/null 2>&1; then
  pass "Tailscale is up"
else
  fail "Tailscale is down (tailscale up)"
fi
if tailscale serve status 2>/dev/null | grep -q 'https://'; then
  pass "Tailscale Serve is configured"
else
  fail "Tailscale Serve is not configured (tailscale serve --bg ${PORT})"
fi
if tailscale funnel status 2>/dev/null | grep -qi 'https://'; then
  fail "Funnel is active and must be reset (tailscale funnel reset)"
else
  pass "Funnel is off"
fi

published="$(docker port penny 41234 2>/dev/null || true)"
case "$published" in 127.0.0.1:*) pass "Docker publishes ${published}" ;; *) fail "Docker publishes '${published:-nothing}', expected 127.0.0.1:${PORT}" ;; esac

if command -v ss >/dev/null 2>&1; then
  listeners="$(ss -ltnH "sport = :${PORT}" 2>/dev/null || true)"
  if printf '%s' "$listeners" | grep -qE '(0\.0\.0\.0|\[::\]):'"${PORT}"'\b'; then
    fail "a public listener is bound to port ${PORT}"
  else
    pass "port ${PORT} has no public listener"
  fi
else
  skip "ss is not installed"
fi

if command -v ufw >/dev/null 2>&1; then
  if ufw status 2>/dev/null | grep -qi '^Status: active'; then pass "ufw is active"; else skip "ufw is not active"; fi
else
  skip "ufw is not installed"
fi

root_source="$(findmnt -no SOURCE / 2>/dev/null || true)"
if [ -n "$root_source" ] && lsblk -s -no TYPE "$root_source" 2>/dev/null | grep -qx crypt; then
  pass "root filesystem is LUKS-encrypted"
else
  fail "root filesystem is not LUKS-encrypted"
fi

if command -v smartctl >/dev/null 2>&1; then
  device="$(lsblk -no PKNAME "$(findmnt -no SOURCE /)" 2>/dev/null | head -n 1)"
  if [ -n "$device" ] && smartctl -H "/dev/$device" 2>/dev/null | grep -qi 'PASSED\|OK'; then
    pass "SMART reports the root disk is healthy"
  else
    skip "SMART health is unavailable for ${device:-root disk}"
  fi
else
  skip "smartmontools is not installed"
fi

newest="$(find "$BACKUP_DIR" -maxdepth 1 -name '*.pennybak' -type f -printf '%T@\n' 2>/dev/null | sort -n | tail -n 1)"
if [ -n "$newest" ]; then
  age_hours=$((($(date +%s) - ${newest%.*} ) / 3600))
  if [ "$age_hours" -le "$MAX_BACKUP_AGE_HOURS" ]; then
    pass "newest .pennybak is ${age_hours}h old"
  else
    fail "newest .pennybak is ${age_hours}h old; unlock the app and run a backup"
  fi
else
  fail "no .pennybak in ${BACKUP_DIR}"
fi

usage="$(df -P "$BACKUP_DIR" 2>/dev/null | awk 'NR==2 {gsub("%", "", $5); print $5}')"
if [ -n "$usage" ] && [ "$usage" -lt 90 ] 2>/dev/null; then
  pass "backup disk is ${usage}% full"
else
  fail "backup disk usage is ${usage:-unknown}%"
fi

logs_mb="$(docker exec penny sh -c 'du -sm /data/logs 2>/dev/null | cut -f1' 2>/dev/null || true)"
if [ -z "$logs_mb" ] || [ "$logs_mb" -lt 200 ] 2>/dev/null; then
  pass "app logs are ${logs_mb:-0} MB"
else
  fail "app logs grew to ${logs_mb} MB; check rotation and free space"
fi

if command -v journalctl >/dev/null 2>&1; then
  journal="$(journalctl --disk-usage 2>/dev/null || true)"
  pass "journald usage: ${journal:-unknown}"
fi

if [ "$failures" -ne 0 ]; then
  echo "${failures} check(s) failed."
  exit 1
fi
echo "All checks passed."
