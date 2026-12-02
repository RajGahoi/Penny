# P0 flows

P0 is a journey that can lose money, data or access. It is a journey, not a route render: a page
returning 200 proves the shell mounted, not that the money is still there.

Every row names the owner, the automated evidence and the command that runs it. A new P0 flow is
added here before its spec is written; a change that removes a P0 row needs a reason in the PR.

| #   | Journey                                                                                  | Why it is P0                                            | Spec                                         | Command          | Owner          |
| --- | ---------------------------------------------------------------------------------------- | ------------------------------------------------------- | -------------------------------------------- | ---------------- | -------------- |
| 1   | Add, edit and undo a manual transaction                                                  | A wrong write moves money                               | `e2e/app.spec.ts`, `e2e/import-text.spec.ts` | `npm run e2e:p0` | Money owner    |
| 2   | Paste a statement, preview it, save and undo the import                                  | A bad import duplicates or loses rows                   | `e2e/import-text.spec.ts`                    | `npm run e2e:p0` | Import owner   |
| 3   | First run lands in onboarding and leaves it permanently                                  | A broken first run is an install nobody can use         | `e2e/onboarding.spec.ts`                     | `npm run e2e:p0` | UX owner       |
| 4   | Lock the app, unlock with a passkey, and recover with the recovery code                  | A lost lock is lost access                              | `e2e/passkey.spec.ts`                        | `npm run e2e:p0` | Security owner |
| 5   | Create the encrypted backup and restore it after changing data                           | A restore that does not bring rows back is data loss    | `e2e/backup.spec.ts`                         | `npm run e2e:p0` | Ops owner      |
| 6   | Bootstrap the first owner, sign out and back in, refuse an admin-only action to a member | A broken auth boundary is an access breach              | `e2e/auth.spec.ts`                           | `npm run e2e:p0` | Security owner |
| 7   | Sync through the browser stream: progress, success, error, 2FA, and 409                  | A stream that never ends leaves the app syncing forever | `e2e/sync.spec.ts`                           | `npm run e2e:p0` | Backend owner  |
| 8   | Every core route renders with one H1, no overflow and no framework error                 | A blank or broken shell hides the money screens         | `e2e/routes.spec.ts` (Tier B)                | `npm run e2e:p0` | UI owner       |
| 9   | Reach the always-on host from a phone in the tailnet; refuse a non-listed user          | A broken remote gate exposes or locks out the money     | `docs/self-host-remote.md` (manual)          | `scripts/self-host/verify.sh` | Ops owner      |
| 10  | Add a manual transaction from an insecure LAN origin (`crypto.randomUUID` missing)      | A secure-context-only API used to throw before every mutation, so the phone could add nothing | `e2e/lan-http.spec.ts`                       | `npm run e2e:p0` | Web/UI owner   |

## Manual charter: Tailscale remote access

Tailscale Serve cannot run in CI. This row is signed off on real hardware before a release that
touches `proxy`:

1. Phone in the tailnet opens `https://<host>.ts.net` and sees the lock screen; unlock succeeds.
2. Remove the phone from the allowed users (or use a second tailnet user): the app answers 403.
3. Send the remote host a request without `Tailscale-Headers-Info`: 403 `remote_proxy_marker_missing`.
4. Turn the app lock off: remote answers 403; turn it back on.
5. `tailscale serve status` shows Serve, `tailscale funnel status` shows no Funnel, and both survive a
   reboot.
6. `scripts/self-host/verify.sh` prints no FAIL for health, LUKS, Docker loopback, backup age and disk.

Owner: Ops owner. Evidence: command output and the tailnet user tested, pasted into the release PR.

## Projects and order

The webServer starts with an empty `e2e/.data`, and every CI invocation deletes it again. Inside one
run the stateful projects run in this order so they cannot race:

`desktop` + `mobile` + `a11y` -> `flows` (onboarding) -> `imports` (text import) -> `lock`
(passkey) -> `profiles` -> `backup` -> `visual` -> `auth`.

`auth` runs last because it leaves `app_users` behind. A spec that needs a clean household resets it
itself through `e2e/fixtures/reset.ts`; a spec that needs rows seeds them through the real API.

## Not P0

- Visual comparison, a11y sweeps and the full-route nightly sweep catch regressions but do not, on
  their own, prove a money or access journey.
- A qualified penetration test and a real-device Safari matrix stay external; see
  `docs/qa/scorecard.md`.
