# Always-on home host with Tailscale remote access

This guide runs Penny on a Linux machine that stays on at home, so the phone reaches it while the
personal computer is off. There is no domain, no public port and no cloud database. The database stays
on the encrypted disk in the house; Tailscale carries only encrypted traffic inside your own tailnet.

The scripted path is `scripts/self-host/install.sh`. It is idempotent and never deletes data, `.env`,
`backups` or `imports`.

> This guide does not promise a zero-bug setup. It closes the known blockers: encrypted disk, no public
> listener, identity-checked remote access, an app lock, tested backups and a documented recovery.

## 1. Hardware and OS

Recommended:

| Item | Minimum | Recommended |
|---|---|---|
| Machine | x86_64 mini-PC | x86_64 mini-PC, 4 cores |
| RAM | 8 GB | 16 GB |
| Disk | 32 GB SSD | 64 GB SSD |
| Network | Ethernet | Ethernet + UPS |
| OS | Debian 12 / Ubuntu 24.04 | Debian 12 or Ubuntu 24.04 LTS |

Raspberry Pi 4/5 with 8 GB and 64-bit Raspberry Pi OS is possible. Chromium and bank pages change
often, so test one bank before committing. A 4 GB Pi is too small for the Docker build.

- Disable sleep and hibernation.
- Set the timezone to `Asia/Jerusalem` and keep NTP enabled.
- Use Ethernet and a UPS. A graceful shutdown matters more than raw speed.

## 2. Disk encryption with LUKS (required)

The database is plaintext SQLite. LUKS is the protection for a stolen or removed disk. Never run real
data on an unencrypted root.

1. Install the OS with full-disk encryption, or convert the root volume before installing Penny. See
   your distribution's LUKS guide; keep `/boot` outside the encrypted volume only when your firmware
   requires it.
2. Keep a **LUKS recovery key offline** (paper, safe, password manager). Do not store it on the same
   disk or in the same backup bucket.
3. Optional TPM2 auto-unlock:

   ```bash
   sudo systemd-cryptenroll --recovery-key /dev/nvme0n1p3   # create the offline recovery key first
   sudo systemd-cryptenroll --tpm2-device=auto /dev/nvme0n1p3
   sudo update-initramfs -u -k all
   ```

4. If TPM2 is not used, unlock with the passphrase at the console after every reboot. That is the
   trade-off: no secret on the disk, but no unattended boot.
5. Test a reboot before trusting the machine. If a kernel update changes the PCR set and TPM unlock
   fails, use the recovery key and re-enroll.
6. Mount the encrypted root so `findmnt -no SOURCE /` reports a device whose `lsblk -s` chain
   contains `crypt`. `scripts/self-host/verify.sh` checks exactly that.

TPM protects against a disk pulled from the machine. It does not protect against an attacker with
full physical access and the machine powered on. Document that trade-off for your household.

`install.sh` refuses to proceed when the root is not LUKS-encrypted. `--allow-unencrypted` exists
only for a disposable test machine and prints a warning.

## 3. Docker

Install Docker Engine and the Compose plugin from the official Docker repository (GPG-verified apt
repository), not a `curl | bash` one-liner on a finance server. Add the `penny` user to the `docker`
group only with the understanding that **docker group membership is root-equivalent**.

The base `docker-compose.yml` publishes `127.0.0.1:41234` only. The self-host overlay
`deploy/self-host/compose.yml` adds:

- `PENNY_BACKEND_V2=on`, so the hourly `backup.check` and maintenance jobs run.
- `PENNY_BACKUP_DIR=/backups`, mounted from `./backups`.
- `PENNY_REMOTE_ACCESS=proxy`, `PENNY_REMOTE_HOST`, `PENNY_REMOTE_USERS`.
- `TZ=Asia/Jerusalem` and `restart: unless-stopped`.

`./backups` is owned by UID 1000 (the `node` user in the container) and mode `0700`. Each
`.pennybak` file is written with mode `0600`. Do not add a second database volume; `penny-data`
stays the database volume.

If you deliberately turn `PENNY_BACKEND_V2` off, the local RPO drops to 24 hours (no hourly snapshot)
and `verify.sh` warns about the older backup. Do not claim a one-hour RPO in that configuration.

## 4. Install

```bash
git clone --branch vX.Y.Z https://github.com/Sergey-Bar/Penny.git Penny
cd Penny
sudo bash scripts/self-host/install.sh \
  --version vX.Y.Z \
  --host penny.tailnet-name.ts.net \
  --users owner@example.com,partner@example.com \
  --backup-remote r2:penny-backups
```

Use a release tag and verify the source (tag plus commit checksum) before running the script. There
is no `curl | bash` step for this server.

The script checks systemd, apt, curl, git, LUKS, Docker and Tailscale, creates the `penny` user and
`/opt/penny`, checks out the tag, writes `.env` with mode `600`, builds, starts, waits for
`/api/health/ready`, configures Serve, and installs the backup and verify timers. It will not
overwrite an existing `.env`, backups or imports.

### Tailscale

The script runs `tailscale up` (optionally with a short-lived `TS_AUTHKEY` in the environment),
reads `DNSName` from `tailscale status --json`, normalizes it (lowercase, no trailing dot or port),
and writes `PENNY_REMOTE_HOST`. If the host is learned after the image was built, the script brings
Compose up again before the health check, so the running app sees the final `.env`.

Serve requires a Tailscale version that injects `Tailscale-Headers-Info`. If Penny answers
`remote_proxy_marker_missing`, update Tailscale; do not bypass the marker check.

Enable HTTPS in the Tailscale admin console (MagicDNS plus HTTPS certificates) and keep key expiry
in mind: disable expiry for the server, or calendar the re-auth.

### Tailscale ACL

Keep the node private to the household. A minimal policy shape:

```json
{
  "acls": [
    { "action": "accept", "src": ["group:household"], "dst": ["tag:penny:443"] },
    { "action": "accept", "src": ["autogroup:member"], "dst": ["autogroup:self:*"] }
  ],
  "groups": { "group:household": ["owner@example.com", "partner@example.com"] },
  "tagOwners": { "tag:penny": ["owner@example.com"] },
  "ssh": []
}
```

- Allow only household users/devices to port 443 on the Penny node.
- Do not share the node and do not publish it.
- Do not tag the phones that use Penny: tagged nodes have no user identity headers, so `proxy` cannot
  authorize them.
- Do not route `*` to the node.

## 5. First access and data move

Do not expose the app publicly during setup. Use an SSH tunnel:

```bash
ssh -L 41234:127.0.0.1:41234 user@server
# then open http://127.0.0.1:41234 locally
```

Migration order (also in `docs/install.md`):

1. On the old computer: Settings → Data → Backup, create a `.pennybak` with a passphrase, and copy it
   over USB or `scp`. Do not use the CLI backup while the app lock is on.
2. **Stop the old instance** (app, sync and Telegram bot) before starting the new one. Two instances
   syncing the same banks create duplicate rows and duplicate bot messages.
3. Install the new host and reach it through the SSH tunnel.
4. Restore the `.pennybak` **before turning on the app lock** (the key is returned by the restore).
   Verify the transaction count, date range and account list.
5. Run the real-backup verifier (below). `npm run restore:drill` is an extra synthetic fixture; it does
   not replace this check.
6. Turn on the app lock, store the recovery code offline, then register a passkey **on the Tailscale
   host** (`https://penny.tailnet-name.ts.net`). A passkey registered on the old hostname does not
   carry over.
7. Configure `proxy` and the allowed users; test from a phone. A request with no marker or a
   non-listed user must get 403.
8. Sync one bank. Use the same bank profile/IP where possible, complete OTP, and confirm re-auth works.
9. After a restore, Telegram requires relinking (`requireRelink`). If `TELEGRAM_BOT_TOKEN` or
   `TELEGRAM_CHAT_ID` are set in `.env`, they are not cleared; remove or rotate them by hand. The
   folder-import path is reset (`resetFolderImportDir`); set it again.
10. Keep the old computer as a fallback for one release cycle.

## 6. Backups and restore drill

Penny writes encrypted `.pennybak` files into `PENNY_BACKUP_DIR` (environment > saved setting >
default) when the app is unlocked. A locked app records `locked` instead of failing; the last good
file stays in place. With `PENNY_BACKEND_V2=on` the hourly job also takes local snapshots: local RPO
is about one hour, offsite RPO about 24 hours.

rclone copies the files daily (`scripts/self-host/backup-sync.sh`, systemd timer
`penny-backup.timer`). The container writes to `/backups` (`PENNY_BACKUP_DIR`); the host scripts use
`PENNY_HOST_BACKUP_DIR=/opt/penny/backups`, the bind-mount source. Use a private bucket with scoped
credentials and, where available, versioning or Object Lock. The rclone config is `600` for root (the
timer reads the `0700` bind-mount folder). No key or passphrase is in the script. The script keeps the
newest 30 remote archives and never prunes below that, so a stalled local backup cannot empty the
offsite copy.

Verify a **real** backup:

```bash
docker exec -it penny \
  node scripts/self-host/verify-backup.mjs --backup /backups/<name>.pennybak
```

Enter the passphrase at the hidden prompt. If a non-interactive run is unavoidable, set
`PENNY_BACKUP_PASSPHRASE` in the environment rather than on the command line.

The verifier decrypts `PENNYBK2`/`PENNYBK1`, runs `quick_check` and `foreign_key_check`, and reports
transaction and migration counts. It never reads the passphrase from argv.

Run a monthly restore:

1. `rclone copy` the newest remote file back into `./backups`.
2. Verify it with the command above.
3. Restore it in a throwaway install (or the Settings restore screen) and compare counts and date
   range. Record the result.

## 7. Monitoring and operations

- `scripts/self-host/verify.sh` is read-only. It checks `/api/health/ready`, the app-lock file,
  `.env` mode/host/users, Tailscale up, Serve and Funnel status, the Docker loopback publish,
  `ss -ltnp`, ufw, LUKS, SMART, backup age and disk space. It returns non-zero per failure.
- `penny-verify.timer` runs it daily. `OnFailure=penny-alert@%n.service` runs
  `scripts/self-host/alert.sh`, which uses `PENNY_ALERT_CMD` if set, otherwise journald.
- There is no "time since unlock" state: after a reboot, sync and the bot wait until a person unlocks
  the app. The phone can unlock remotely through the app lock.
- Check `journalctl -u penny-verify.service` and `docker compose logs -f penny` when an alert fires.

### Host hardening

- SSH: key-only authentication, password login disabled, a non-root admin user with `sudo`. Keep a
  second admin key offline.
- Firewall: `ufw default deny incoming`, allow SSH and the tailnet interface only. Docker writes its
  own iptables rules and can bypass ufw, which is why the Compose file must publish only
  `127.0.0.1:41234`; `ss -ltnp` and `verify.sh` check that no public listener exists.
- Keep `tailscaled` and Docker enabled at boot. Timezone `Asia/Jerusalem`, NTP on.
- Enable `unattended-upgrades` for OS security patches and reboot on a schedule you control.

### Update and rollback

```bash
sudo bash scripts/self-host/update.sh
```

It wraps `scripts/docker/update.sh` with the self-host Compose overlay: backup, newest release tag,
build (tests run in the build), switch, health check, rollback to the previous image on failure. It
requires a git checkout. A tarball install must be replaced with a newer verified tag or moved to a
git checkout.

OS security updates come from `unattended-upgrades`; schedule a reboot window and expect a manual
unlock after reboot.

### Full rollback

`PENNY_REMOTE_ACCESS=off` alone may leave a saved host in the file. Do all of:

```bash
# .env: PENNY_REMOTE_ACCESS=off
docker exec penny rm -f /data/remote-access.json
sudo tailscale serve reset
sudo tailscale funnel reset
cd /opt/penny
docker compose -f docker-compose.yml -f deploy/self-host/compose.yml up -d
ss -ltnp | grep 41234
tailscale serve status
```

## 8. Failure and recovery

| Failure | Behaviour | Recovery |
|---|---|---|
| Tailscale down | No remote access; local sync continues | `tailscale up`; check ACL |
| Internet down | Sync retries; local UI works | Check logs; wait |
| Reboot | LUKS unlock (TPM or manual), then app lock | Unlock remotely; sync resumes |
| Power loss | UPS; LUKS/app lock | Run verify, check backup |
| Disk full | verify fails; backup stops | Prune build cache/old backups |
| Backup locked | `status: locked`; last file stays | Unlock and run a backup |
| rclone down | Local backups remain | Run `backup-sync.sh` again |
| Corrupt DB | Restore `.pennybak` or hourly snapshot | `verify-backup` then restore |
| Lost Tailscale account | No remote access | Account recovery or a new tailnet |
| Lost phone | Tailscale device still trusted | Revoke the device; app lock; recovery code |
| Lost passphrase/recovery | Locked out | Backup restore; otherwise no access |
| Stolen machine | LUKS + app lock | Revoke device, rotate bank credentials, restore |
| Bank asks for OTP | Sync stops | Complete OTP in the UI/Telegram; re-auth |
| SMART warning | verify fails | Replace the disk, restore |
| UPS on battery | Planned shutdown | NUT/graceful stop; LUKS/app lock after boot |

## 9. What not to do

- Do not use Tailscale Funnel, a public tunnel, port forwarding or a public DNS record for Penny.
- Do not publish Docker on `0.0.0.0`; only `127.0.0.1:41234`.
- Do not add the tailnet host to `PENNY_ALLOWED_HOSTS`; `PENNY_REMOTE_HOST` is the only place it
  belongs, so the proxy gate cannot be bypassed.
- Do not rely on a password alone or disable the app lock.
- Do not run Vercel or Neon for real data: Penny needs local SQLite, Chromium and a filesystem.
- Do not use an unencrypted disk, and do not keep the LUKS recovery key on the same machine.
- Do not run the old and new instances at the same time.
- Do not assume the Cloudflare path and the Tailscale path are interchangeable: `named` verifies a
  Cloudflare JWT, `proxy` verifies Tailscale Serve headers.
