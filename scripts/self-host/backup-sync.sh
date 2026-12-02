#!/usr/bin/env bash
# Copy encrypted .pennybak files to an rclone remote, verify the copy and prune old remote files.
# The backups are already encrypted by Penny; this script never handles the passphrase or the key.
#
#   bash scripts/self-host/backup-sync.sh [--remote remote:penny-backups] [--dir /opt/penny/backups]
#     [--keep-days 30]
set -euo pipefail

DIR="${PENNY_HOST_BACKUP_DIR:-/opt/penny/backups}"
REMOTE="${PENNY_BACKUP_REMOTE:-}"
# Keep this many newest remote archives (daily backups make 30 ≈ the 30-day retention).
KEEP_NEWEST="${PENNY_BACKUP_KEEP_NEWEST:-30}"

die() {
  echo "ERROR: $*" >&2
  exit 1
}

while [ $# -gt 0 ]; do
  case "$1" in
    --remote) REMOTE="${2:?--remote needs rclone:path}"; shift 2 ;;
    --dir) DIR="${2:?--dir needs a path}"; shift 2 ;;
    --keep-newest) KEEP_NEWEST="${2:?--keep-newest needs a number}"; shift 2 ;;
    *) die "Unknown option: $1" ;;
  esac
done

command -v rclone >/dev/null 2>&1 || die "rclone is not installed."
[ -n "$REMOTE" ] || die "Set PENNY_BACKUP_REMOTE or pass --remote remote:penny-backups."
[ -d "$DIR" ] || die "Backup folder $DIR does not exist."

shopt -s nullglob
files=("$DIR"/*.pennybak)
if [ "${#files[@]}" -eq 0 ]; then
  echo "No .pennybak files in $DIR yet; nothing to copy. Unlock the app and run a backup first."
  exit 0
fi

echo "Copying ${#files[@]} encrypted backup(s) to $REMOTE"
rclone copy "$DIR" "$REMOTE" --include '*.pennybak' --transfers 2 --checkers 4
rclone check "$DIR" "$REMOTE" --include '*.pennybak' --one-way

if [ "$KEEP_NEWEST" -gt 0 ] 2>/dev/null; then
  mapfile -t remote_files < <(rclone lsf "$REMOTE" --files-only --include '*.pennybak' | sort -r)
  if [ "${#remote_files[@]}" -gt "$KEEP_NEWEST" ]; then
    echo "Removing ${#remote_files[@]} - ${KEEP_NEWEST} old remote backup(s)"
    for name in "${remote_files[@]:$KEEP_NEWEST}"; do
      [ -n "$name" ] && rclone deletefile "$REMOTE/$name"
    done
  fi
fi

echo "Remote backup copy verified."
