# Contributing to Penny

[עברית](CONTRIBUTING.md) · [README](README.en.md)

Thanks for helping. Penny is a solo open source project and anyone may improve it or add features, no permission needed. Penny handles people's bank data, so the bar is: **correct, private, and tested.**

Looking for a first task? See [ROADMAP.md](ROADMAP.md) and [docs/roadmap/GOOD-FIRST-ISSUES.md](docs/roadmap/GOOD-FIRST-ISSUES.md).

## The short version

1. Fork, branch, change, open a Pull Request against `main`.
2. Make CI green. A PR is merged only when every check passes.
3. Keep the PR small and about one thing. Describe what and why in the template.

For a big feature, open an issue first so we agree on the direction before you spend the time. Small fixes need no discussion.

## Set up

```bash
git clone https://github.com/<you>/Penny.git
cd Penny
npm install
npm run dev        # http://127.0.0.1:3000
```

Node.js 22 or newer. Try the app on a made-up household without touching real data: `npm run demo`.

## Before you open a PR

Run what CI runs:

```bash
npx tsc --noEmit        # types
npm run lint            # zero warnings allowed
npm run format:check    # Prettier; fix with: npm run format
npm test                # Vitest
npm run knip            # unused files, exports and dependencies
```

Also needed when relevant: `npx playwright test` (end to end, optional for small changes) and `npm run check:anonymity` (see below).

CI also runs the suite on **Windows**, a coverage floor (and 90% coverage of the lines you change, `npm run check:diff-coverage`), a dependency audit and a Docker build. If coverage drops because your new code has no tests, CI fails: add the tests.

## Good first places

- **A bank:** add it to `BANK_PROVIDERS` in `src/lib/types.ts` and map it in `src/server/scrapers/index.ts`.
- **An AI provider:** implement `AIProvider` from `src/server/ai/types.ts` and register it in `src/server/ai/factory.ts`.
- **Israeli numbers:** tax brackets, ceilings and rates live in `src/lib/il-defaults.ts`, each with its year and source. Updates with an official source are especially welcome.
- **A language:** add `<locale>.json` under `src/i18n/messages/` with the keys of `en.json`, and register it in `src/i18n/routing.ts`.
- **A bank statement format:** see [docs/importing.md](docs/importing.md).

## Code map

```
Penny/
├── src/
│   ├── app/              Next.js App Router: pages (home, transactions, budget, fi,
│   │                     investments, calculators, learn, settings, setup, profiles…) and api/
│   ├── components/       UI by area: home, dashboard, transactions, calculators, fi,
│   │                     settings, setup, profiles, a11y, layout, ui (shared primitives)
│   ├── content/          Knowledge-center guides
│   ├── i18n/messages/    he.json and en.json
│   ├── lib/              Pure, tested logic: budgets, pacing, tax, pension, mortgage,
│   │                     Israeli defaults with sources (il-defaults.ts), Pip
│   └── server/
│       ├── ai/           Claude, Ollama and CLI-agent providers
│       ├── bot/          Telegram bot
│       ├── db/           SQLite, numbered migrations, queries
│       ├── scrapers/     Bank and card sync
│       ├── pension/      Pension and savings sync
│       └── lib/          Encryption, dedupe, transfer detection, import folder
├── tests/                Vitest unit tests (and tests/e2e scanners for overlap and contrast)
├── e2e/                  Playwright end-to-end tests
├── desktop/              Electron desktop shell and installer
├── docker/               Egress-proxy add-on for docker-compose.yml
├── docs/                 Longer docs: features, install, importing, MCP, security, testing
├── scripts/              Setup, backup, demo, MCP server, docs/site screenshot capture
│   ├── docker/           Start and update launchers for the Docker install
│   └── service/          Always-on service installers
├── website/              The public site (GitHub Pages)
└── data/                 Database and key (gitignored)
```

Routes in `src/app/api` stay thin; the logic lives in `src/server/` and `src/lib/`. Database changes are a **new** numbered file in `src/server/db/migrations/`; never edit one that has shipped. This Next.js version differs from older ones, so read [AGENTS.md](AGENTS.md) before using Next APIs from memory.

## Rules

- TypeScript strict. No `any` without a comment saying why.
- Every new pure function gets a Vitest test.
- UI text goes in both `he.json` and `en.json`. Hebrew text does not use the product name.
- Commits follow Conventional Commits: `feat:`, `fix:`, `docs:`, `refactor:`, `test:`, `chore:`.
- Comments explain *why*, not *what*. No em dashes in code, commits or docs.
- UI copy never names competitors.
- Never commit real bank data, passwords, account numbers, or screenshots that show them.
- Anything that sends data off the machine is opt-in and off by default.

## Anonymity

Research notes often come from named products, advisers, forums or paid reports. Do not copy names, prose or proprietary structures into the repository. Write the finding in your own words, cite the source only in the private research log, and keep the product name out of code, tests, comments, docs, UI copy and commit messages.

The check reads hashed terms from `PENNY_ANON_TERM_HASHES` (or the legacy `PENNY_ANON_SOURCE_HASHES`) and optional plaintext terms from `PENNY_ANON_TERMS`. Hashes are SHA-256 of a normalized one-to-four-word phrase. CI can set the secret; without it the check reports that no source hashes are configured and passes.

```bash
npm run check:anonymity        # scan tracked files, or the tree when git is unavailable
npm run check:anonymity:diff   # scan only added lines when a git diff exists
```

If the check finds a match, rewrite the line. Do not add an allowlist entry to silence a real source name.

## Security

Found a vulnerability? Report it privately as described in [SECURITY.md](SECURITY.md), not in an issue.
