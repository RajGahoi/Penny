#!/usr/bin/env bash
# Best-effort failure notification for the systemd timers. PENNY_ALERT_CMD is optional and takes
# the message as its last argument; without it the message goes to journald.
set -euo pipefail

unit="${1:-unknown}"
message="Penny self-host unit ${unit} failed at $(date -Is). See: journalctl -u ${unit}"

if [ -n "${PENNY_ALERT_CMD:-}" ]; then
  # shellcheck disable=SC2086
  sh -c "$PENNY_ALERT_CMD \"\$1\"" _ "$message"
else
  logger -t penny "$message"
fi
