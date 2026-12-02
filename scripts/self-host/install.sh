#!/usr/bin/env bash
# Install Penny as an always-on Linux host with Docker, LUKS and Tailscale Serve.
#
#   sudo bash scripts/self-host/install.sh --version v1.2.0 --host penny.tailnet.ts.net \
#     --users owner@example.com,partner@example.com
#
# The script is idempotent: it never deletes data, .env, backups or imports. It refuses an
# unencrypted root filesystem unless --allow-unencrypted is passed explicitly.
set -euo pipefail
umask 077

REPO_URL="${PENNY_REPO_URL:-https://github.com/Sergey-Bar/Penny.git}"
PENNY_DIR=/opt/penny
VERSION=""
HOST=""
USERS=""
BACKUP_REMOTE=""
DRY_RUN=0
SKIP_DOCKER=0
SKIP_TAILSCALE=0
ALLOW_UNENCRYPTED=0
PORT=41234

usage() {
  cat <<'EOF'
Usage: sudo bash scripts/self-host/install.sh [options]

  --dir <path>              Install directory (default /opt/penny)
  --version <vX.Y.Z>        Release tag to install (default: newest release tag)
  --host <name.ts.net>      Tailscale Serve hostname (default: read from tailscale status)
  --users a@example.com,b@example.com
                            Allowed Tailscale logins (required for proxy mode)
  --backup-remote <rclone:path>
                            rclone destination for daily encrypted backup copies
  --dry-run                 Run every check, then print the plan without changing anything
  --skip-docker             Do not install Docker
  --skip-tailscale          Do not install or start Tailscale
  --allow-unencrypted       Explicitly allow a root disk without LUKS (not recommended)
  -h, --help                Show this help
EOF
}

die() {
  echo "ERROR: $*" >&2
  exit 1
}

note() {
  echo "== $*"
}

confirm() {
  [ -t 0 ] || die "$* (run interactively, or install it yourself first)"
  local answer
  read -r -p "$* [y/N] " answer
  case "$answer" in y | Y | yes | YES) return 0 ;; *) return 1 ;; esac
}

run() {
  if [ "$DRY_RUN" = 1 ]; then
    printf 'DRY RUN: %s\n' "$*"
    return 0
  fi
  "$@"
}

while [ $# -gt 0 ]; do
  case "$1" in
    --dir) PENNY_DIR="${2:?--dir needs a path}"; shift 2 ;;
    --version) VERSION="${2:?--version needs a tag}"; shift 2 ;;
    --host) HOST="${2:?--host needs a name}"; shift 2 ;;
    --users) USERS="${2:?--users needs a list}"; shift 2 ;;
    --backup-remote) BACKUP_REMOTE="${2:?--backup-remote needs a destination}"; shift 2 ;;
    --dry-run) DRY_RUN=1; shift ;;
    --skip-docker) SKIP_DOCKER=1; shift ;;
    --skip-tailscale) SKIP_TAILSCALE=1; shift ;;
    --allow-unencrypted) ALLOW_UNENCRYPTED=1; shift ;;
    -h | --help) usage; exit 0 ;;
    *) die "Unknown option: $1 (use --help)" ;;
  esac
done

[ "$(id -u)" -eq 0 ] || die "Run this script with sudo."
[ -r /etc/os-release ] || die "Unsupported system: /etc/os-release is missing."
# shellcheck disable=SC1091
. /etc/os-release
case "${ID:-}" in
  debian | ubuntu | raspbian) ;;
  *) die "Supported systems: Debian 12, Ubuntu 24.04, Raspberry Pi OS 64-bit. Found ${PRETTY_NAME:-unknown}." ;;
esac
case "$(uname -m)" in
  x86_64 | aarch64) ;;
  *) die "Unsupported architecture: $(uname -m). Use x86_64, or ARM64 only after a Chromium/bank test." ;;
esac
command -v systemctl >/dev/null 2>&1 || die "systemd is required."
command -v apt-get >/dev/null 2>&1 || die "apt-get is required."
command -v curl >/dev/null 2>&1 || die "curl is required."
command -v git >/dev/null 2>&1 || die "git is required."
command -v findmnt >/dev/null 2>&1 || die "util-linux (findmnt) is required."

note "Preflight: disk encryption"
root_source="$(findmnt -no SOURCE / 2>/dev/null || true)"
encrypted=0
if [ -n "$root_source" ] && command -v lsblk >/dev/null 2>&1; then
  if lsblk -s -no TYPE "$root_source" 2>/dev/null | grep -qx crypt; then encrypted=1; fi
fi
if [ "$encrypted" != 1 ]; then
  if [ "$ALLOW_UNENCRYPTED" != 1 ]; then
    die "The root filesystem is not LUKS-encrypted. Encrypt the disk first (see docs/self-host-remote.md), or pass --allow-unencrypted to accept the risk explicitly."
  fi
  echo "WARNING: the root filesystem is not encrypted. The database and key will be readable if the disk is stolen."
fi

note "Preflight: Docker"
if [ "$SKIP_DOCKER" != 1 ] && [ "$DRY_RUN" != 1 ] && ! command -v docker >/dev/null 2>&1; then
  confirm "Docker is not installed. Install docker.io and the Compose plugin from the distribution now?" ||
    die "Install Docker Engine and the Compose plugin, then run this script again."
  run apt-get update
  run apt-get install -y --no-install-recommends docker.io
  for pkg in docker-compose-plugin docker-compose-v2 docker-compose; do
    if ! docker compose version >/dev/null 2>&1; then run apt-get install -y --no-install-recommends "$pkg" || true; fi
  done
fi
if [ "$SKIP_DOCKER" != 1 ] && [ "$DRY_RUN" != 1 ]; then
  command -v docker >/dev/null 2>&1 || die "Docker is still missing."
  run systemctl enable --now docker
  docker compose version >/dev/null 2>&1 || die "The Docker Compose plugin is required (docker compose, not docker-compose)."
fi

note "Preflight: Tailscale"
if [ "$SKIP_TAILSCALE" != 1 ] && [ "$DRY_RUN" != 1 ] && ! command -v tailscale >/dev/null 2>&1; then
  confirm "Tailscale is not installed. Add the official Tailscale apt repository (GPG) and install it now?" ||
    die "Install Tailscale from https://tailscale.com/download/linux and run this script again."
  codename="${VERSION_CODENAME:-}"
  [ -n "$codename" ] || die "Could not determine the distribution codename; install Tailscale manually."
  repo_id="$ID"
  [ "$ID" = "raspbian" ] && repo_id="debian"
  base="https://pkgs.tailscale.com/stable/${repo_id}/${codename}"
  run mkdir -p /usr/share/keyrings
  run curl -fsSL "${base}.noarmor.gpg" -o /usr/share/keyrings/tailscale-archive-keyring.gpg
  run curl -fsSL "${base}.tailscale-keyring.list" -o /etc/apt/sources.list.d/tailscale.list
  run apt-get update
  run apt-get install -y --no-install-recommends tailscale
fi
if [ "$SKIP_TAILSCALE" != 1 ] && [ "$DRY_RUN" != 1 ]; then
  command -v tailscale >/dev/null 2>&1 || die "Tailscale is still missing."
  run systemctl enable --now tailscaled
  tailscale version | head -n 1 || true
fi

note "Preflight: rclone"
if [ -n "$BACKUP_REMOTE" ] && [ "$DRY_RUN" != 1 ] && ! command -v rclone >/dev/null 2>&1; then
  confirm "rclone is not installed. Install it from the distribution now?" ||
    die "Install rclone and configure the remote before using --backup-remote."
  run apt-get update
  run apt-get install -y --no-install-recommends rclone
fi

if [ -z "$VERSION" ]; then
  note "Resolving the newest release tag"
  VERSION="$(git ls-remote --tags --refs "$REPO_URL" 2>/dev/null |
    sed 's#.*refs/tags/##' | grep -E '^v[0-9]+\.[0-9]+\.[0-9]+$' | sort -V | tail -n 1)"
  [ -n "$VERSION" ] || die "Could not read release tags from $REPO_URL. Pass --version vX.Y.Z."
fi
case "$VERSION" in v[0-9]*) ;; *) die "Install a release tag such as v1.2.0, not '$VERSION'." ;; esac

note "Plan"
echo "  directory : $PENNY_DIR"
echo "  release   : $VERSION"
echo "  host      : ${HOST:-<from tailscale status>}"
echo "  users     : ${USERS:-<none>}"
echo "  backups   : ${BACKUP_REMOTE:-<local only>}"

if [ "$DRY_RUN" = 1 ]; then
  echo "Dry run complete. Nothing was changed."
  exit 0
fi

note "Service account and directory"
if ! id penny >/dev/null 2>&1; then
  useradd --system --create-home --home-dir "$PENNY_DIR" --shell /usr/sbin/nologin penny
fi
if getent group docker >/dev/null 2>&1; then usermod -aG docker penny || true; fi
install -d -m 0750 -o penny -g penny "$PENNY_DIR"

as_penny() { runuser -u penny -- "$@"; }

note "Release checkout"
if [ -d "$PENNY_DIR/.git" ]; then
  as_penny git -C "$PENNY_DIR" fetch --tags --force
  as_penny git -C "$PENNY_DIR" checkout --quiet "$VERSION"
elif [ -n "$(ls -A "$PENNY_DIR" 2>/dev/null || true)" ]; then
  die "$PENNY_DIR exists and is not a git checkout. Move it aside or choose another --dir."
else
  as_penny git clone --branch "$VERSION" --depth 1 "$REPO_URL" "$PENNY_DIR"
fi
# The container runs as UID 1000 and owns backups/imports. Do not chown those trees on a rerun:
# restored .pennybak files and imported statements must stay readable by the container.
find "$PENNY_DIR" \
  -path "$PENNY_DIR/backups" -prune -o \
  -path "$PENNY_DIR/imports" -prune -o \
  -exec chown penny:penny {} +

note "Writable folders"
install -d -m 0700 -o 1000 -g 1000 "$PENNY_DIR/backups"
install -d -m 0750 -o 1000 -g 1000 "$PENNY_DIR/imports"

note "Tailscale topology"
if [ "$SKIP_TAILSCALE" != 1 ]; then
  if ! tailscale status >/dev/null 2>&1; then
    if [ -n "${TS_AUTHKEY:-}" ]; then
      auth_key_file="$(mktemp)"
      trap 'rm -f "$auth_key_file"' EXIT
      chmod 600 "$auth_key_file"
      printf '%s' "$TS_AUTHKEY" >"$auth_key_file"
      tailscale up --auth-key "file:${auth_key_file}" --ssh=false
      rm -f "$auth_key_file"
    else
      tailscale up --ssh=false
    fi
  fi
  if [ -z "$HOST" ]; then
    HOST="$(tailscale status --json | sed -n 's/.*"DNSName": *"\([^"]*\)".*/\1/p' | head -n 1)"
  fi
  [ -n "$HOST" ] || die "Could not read the Tailscale DNS name. Pass --host <name>.ts.net."
fi
HOST="$(printf '%s' "$HOST" | sed 's#^https\?://##' | tr '[:upper:]' '[:lower:]' | sed 's/\.$//' | cut -d/ -f1 | cut -d: -f1)"
case "$HOST" in
  *.ts.net) ;;
  *) die "The remote host must end in .ts.net (MagicDNS). Got '$HOST'." ;;
esac
if [ -z "$USERS" ]; then
  die "At least one allowed Tailscale user is required (--users a@example.com,b@example.com)."
fi
normalized_users=""
while IFS= read -r user; do
  user="$(printf '%s' "$user" | tr '[:upper:]' '[:lower:]')"
  [ -z "$user" ] && continue
  printf '%s' "$user" | grep -Eq '^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)+$' ||
    die "Invalid Tailscale user: $user"
  case ",$normalized_users," in *",$user,"*) continue ;; esac
  normalized_users="${normalized_users:+$normalized_users,}$user"
done <<< "$(printf '%s' "$USERS" | tr ' ,;' '\n')"
[ -n "$normalized_users" ] || die "No valid Tailscale users were provided."
USERS="$normalized_users"

note "Environment"
ENV_FILE="$PENNY_DIR/.env"
if [ ! -f "$ENV_FILE" ]; then install -m 0600 -o penny -g penny /dev/null "$ENV_FILE"; fi
chmod 600 "$ENV_FILE"
set_env() {
  local key="$1" value="$2" escaped
  escaped="$(printf '%s' "$value" | sed 's/[&|\\]/\\&/g')"
  if grep -q "^${key}=" "$ENV_FILE"; then
    sed -i "s|^${key}=.*|${key}=${escaped}|" "$ENV_FILE"
  else
    printf '%s=%s\n' "$key" "$value" >>"$ENV_FILE"
  fi
}
if grep -q '^PENNY_REMOTE_ACCESS=' "$ENV_FILE"; then
  echo "Keeping existing PENNY_REMOTE_ACCESS=$(sed -n 's/^PENNY_REMOTE_ACCESS=//p' "$ENV_FILE" | tail -n 1)"
else
  set_env PENNY_REMOTE_ACCESS proxy
fi
set_env PENNY_REMOTE_HOST "$HOST"
set_env PENNY_REMOTE_USERS "$USERS"
set_env PENNY_BACKEND_V2 on
set_env PENNY_BACKUP_DIR /backups
set_env PENNY_HOST_BACKUP_DIR "$PENNY_DIR/backups"
set_env TZ Asia/Jerusalem
if [ -n "$BACKUP_REMOTE" ]; then set_env PENNY_BACKUP_REMOTE "$BACKUP_REMOTE"; fi
chown penny:penny "$ENV_FILE"
REMOTE_MODE="$(sed -n 's/^PENNY_REMOTE_ACCESS=//p' "$ENV_FILE" | tail -n 1)"

note "Build and start"
cd "$PENNY_DIR"
export PENNY_COMMIT="$(git rev-parse --short HEAD 2>/dev/null || echo unknown)"
run docker compose -f docker-compose.yml -f deploy/self-host/compose.yml build
run docker compose -f docker-compose.yml -f deploy/self-host/compose.yml up -d --remove-orphans

note "Health"
healthy=0
for _ in $(seq 1 40); do
  if curl -fsS "http://127.0.0.1:${PORT}/api/health/ready" >/dev/null 2>&1; then
    healthy=1
    break
  fi
  sleep 3
done
if [ "$healthy" != 1 ]; then
  docker compose -f docker-compose.yml -f deploy/self-host/compose.yml logs --tail 40 penny || true
  die "Penny did not become healthy. Data was not deleted. Fix the error and run this script again."
fi

note "Tailscale Serve"
if [ "$SKIP_TAILSCALE" != 1 ] && [ "$REMOTE_MODE" = "proxy" ]; then
  bash "$PENNY_DIR/scripts/self-host/tailscale-serve.sh" --port "$PORT" --host "$HOST"
elif [ "$REMOTE_MODE" != "proxy" ]; then
  echo "Skipping Tailscale Serve: PENNY_REMOTE_ACCESS=$REMOTE_MODE (not proxy)."
fi

note "Timers"
if [ -d /etc/systemd/system ]; then
  for unit in penny-backup.service penny-backup.timer penny-verify.service penny-verify.timer penny-alert@.service; do
    if [ -f "$PENNY_DIR/deploy/self-host/$unit" ]; then
      sed "s#/opt/penny#$PENNY_DIR#g" "$PENNY_DIR/deploy/self-host/$unit" >"/etc/systemd/system/$unit"
    fi
  done
  systemctl daemon-reload
  systemctl enable --now penny-verify.timer
  if [ -n "$BACKUP_REMOTE" ] || grep -q '^PENNY_BACKUP_REMOTE=.' "$ENV_FILE"; then
    systemctl enable --now penny-backup.timer
  else
    echo "No --backup-remote set: penny-backup.timer is installed but not enabled."
  fi
fi

note "Done"
cat <<EOF
Penny is running on http://127.0.0.1:${PORT} and is served to the tailnet at https://${HOST}.

Next:
  1. Open an SSH tunnel: ssh -L ${PORT}:127.0.0.1:${PORT} <user>@<server>
     Then browse http://127.0.0.1:${PORT}, restore a .pennybak, and turn on the app lock.
  2. Create a passkey on https://${HOST} and store the recovery code offline.
  3. From a phone in the tailnet open https://${HOST}; a non-listed user must get 403.
  4. Run scripts/self-host/verify.sh and scripts/self-host/verify-backup.mjs on a real backup.

The root disk is LUKS-encrypted. Keep a recovery key offline, and use a UPS.
EOF
