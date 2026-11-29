# Supply-chain protection

Penny depends on third-party bank scrapers that read bank credentials and run inside the server
process. A malicious release of one of those packages could read the database, the encryption key,
the AI keys and every credential the process can decrypt, then send them anywhere the process can
reach. The controls below reduce the chance of that happening; they do not make an in-process
dependency safe.

## Implemented controls

| Control                                      | Where                                                                   | What it stops                                                                                                                 |
| -------------------------------------------- | ----------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Exact scraper versions + lockfile integrity  | `package.json`, `package-lock.json`                                     | An unpinned range silently picking up a new release                                                                           |
| Reviewed dependency allowlist                | `security/dependency-allowlist.json`, `scripts/verify-dependencies.mjs` | A changed version, tarball URL, registry, license or install script reaching CI without an explicit, visible allowlist update |
| No lifecycle scripts                         | `.npmrc`, CI, Dockerfile, release workflow (`npm ci --ignore-scripts`)  | `preinstall`/`install`/`postinstall` code running during install                                                              |
| Registry signatures and attestations         | `npm run security:signatures` in the CI `dependencies` job              | Tampered tarballs that do not match the registry signature                                                                    |
| Critical advisory gate                       | `npm run security:audit:gate`                                           | New critical advisories in production dependencies                                                                            |
| Filesystem, image, secret and workflow scans | CI `trivy`, `trivy-image`, CodeQL, `zizmor`                             | Known vulnerable dependencies, image packages, committed secrets and unsafe workflow patterns                                 |
| Delayed, grouped updates                     | `.github/dependabot.yml`                                                | A bot PR arriving minutes after a compromised release; the cooldown gives the registry time to yank it                        |
| Container isolation                          | `Dockerfile`                                                            | Scrapers do not run directly on the host and only the `/data` volume is mounted                                               |

The allowlist covers the scraper stack: `israeli-bank-scrapers`, the browserless fork,
`israeli-pension-scrapers`, Puppeteer and its plugins, `@puppeteer/browsers`, `boopface` and
`unpdf`. It is a tripwire, not a signature of trust: changing a package requires changing the
allowlist in the same PR, so the change is visible in review and in git history.

## Updating a scraper

1. Open the Dependabot PR or bump the exact version manually.
2. Review the lockfile diff: version, `resolved` URL, `integrity`, license and `hasInstallScript`.
3. Inspect the published package (tarball contents and package.json scripts) before approving.
4. Run `npm run security:deps`; it fails until the allowlist is updated.
5. Update the allowlist deliberately with `npm run security:deps:update`, then review that diff too.
6. Run `npm run security:gate`, `npm test` and the import/sync tests.
7. Never merge a scraper update with `--admin` or with a failing dependency/security job.

## Residual risk

The scrapers still run in the same Node process as the rest of the server. A sufficiently malicious
package can read the SQLite database, the encryption key file and the process environment, and can
open any outbound connection. The current controls make a supply-chain compromise less likely and
much more visible; they do not prevent exfiltration once malicious code is running in-process.

The strongest next step is process/network isolation: run bank scraping in a separate container (or
a permission-restricted child process) that receives one credential at a time, has no read access
to the data volume and can only reach the bank/CDN domains it needs. That is an architectural
change, not a dependency-policy change, and should be treated as a separate project.

If a scraper compromise is suspected: disable sync, change the bank passwords, review sync runs
and outbound connections, restore a pre-compromise backup, and rotate the encryption key and any
API keys. Merely reverting the package version is not enough once code has run with access to
secrets.
