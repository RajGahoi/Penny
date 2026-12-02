#!/usr/bin/env bash
# Update a self-host install through the normal Docker update path: back up the data, build the
# new release (tests run during the build), switch, and roll back if the new image is unhealthy.
# The Compose overlay is included so the backup volume and proxy environment stay in effect.
#
#   sudo bash scripts/self-host/update.sh
set -euo pipefail

DIR="${PENNY_DIR:-/opt/penny}"
[ -d "$DIR" ] || { echo "ERROR: $DIR not found." >&2; exit 1; }
[ -d "$DIR/.git" ] || {
  echo "This install is not a git checkout. Download the new release tarball, verify its checksum, and reinstall; see docs/self-host-remote.md." >&2
  exit 1
}

cd "$DIR"
export COMPOSE_FILE="$DIR/docker-compose.yml:$DIR/deploy/self-host/compose.yml"
echo "Updating with COMPOSE_FILE=$COMPOSE_FILE"
# The checkout belongs to the penny service user; running git as root triggers git's
# dubious-ownership check, which makes the updater think there is no remote and rebuild old code.
if [ "$(id -u)" -eq 0 ]; then
  exec runuser -u penny -- env COMPOSE_FILE="$COMPOSE_FILE" bash "$DIR/scripts/docker/update.sh"
fi
exec env COMPOSE_FILE="$COMPOSE_FILE" bash "$DIR/scripts/docker/update.sh"
