<div align="center">

# Penny

**All of your household's money in one place, on your own computer.**

[![Release](https://img.shields.io/github/v/release/Sergey-Bar/Penny?style=flat-square&color=5541cc)](https://github.com/Sergey-Bar/Penny/releases/latest)
[![Downloads](https://img.shields.io/github/downloads/Sergey-Bar/Penny/total?style=flat-square&color=2ea44f&label=downloads)](https://github.com/Sergey-Bar/Penny/releases)
[![CI](https://img.shields.io/github/actions/workflow/status/Sergey-Bar/Penny/ci.yml?branch=main&style=flat-square&label=tests)](https://github.com/Sergey-Bar/Penny/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=flat-square)](LICENSE)

[**Download**](https://github.com/Sergey-Bar/Penny/releases/latest) · [Try it in your browser](https://penny-finance-demo.vercel.app) · [Website](https://sergey-bar.github.io/Penny/en/) · [README בעברית](README.md)

![Penny's home screen with a sample household](website/demo/en/home.webp)

</div>

Penny is a personal finance app for Israeli households. It connects to your bank and credit cards, pulls your transactions every day and sorts them for you. Open it and you see what came in, what went out, what will be left at the end of the month, and how your pension is doing.

It installs like any other program: no sign-up, no subscription, and no server your data is sent to. Free and open source (MIT), Hebrew first and right-to-left, with a full English interface.

[Local roadmap board](docs/roadmap/board.html) · [Roadmap](ROADMAP.md) · [Contributor playbook](docs/roadmap/CONTRIBUTOR-PLAYBOOK.md)

**Jump to:** [What it does](#what-it-does) · [Install](#install) · [Privacy](#privacy) · [FAQ](#faq) · [Docs](#documentation) · [Contributing](#contributing)

## What it does

| | |
|---|---|
| **Pulls transactions for you** | 18 Israeli banks and card companies, synced daily. Anything else comes in from an Excel or CSV file. |
| **Sorts them** | Recognizes Israeli merchants and remembers your rules. Works without AI too. |
| **Budget and forecast** | What is left in each category, which charges are still coming, and the balance after them. |
| **Pension and investments** | Balances from 8 pension funds and investment houses, your fees against the market, and net worth over time. |
| **Finds money you are losing** | High management fees, duplicate insurance, bank fees and a tax refund you may be owed, as one yearly figure. |
| **Keeps you posted on Telegram** | A summary three times a week, new spending, and a reminder before charges. |

Also: 25+ calculators (mortgage, tax credit points, rent vs. buy), household profiles, phone access on your home network, and a connection for AI agents. The full list is on the [website](https://sergey-bar.github.io/Penny/en/features.html) and in [docs/features.md](docs/features.md).

<div align="center">

| Budget | Transactions |
|:---:|:---:|
| ![Budget by category](website/demo/en/budget.webp) | ![Transactions from every account](website/demo/en/transactions.webp) |

</div>

## Install

**Easiest, the desktop app:**

1. Download the installer for Windows or Mac from the [latest release](https://github.com/Sergey-Bar/Penny/releases/latest) and run it.
2. Connect a bank or credit card, or drop in a file you downloaded from the bank.
3. That's it. From here your transactions update every day.

On Windows the app updates itself. The installer is unsigned, so Windows or macOS may warn you on first launch; the steps are in [docs/install.md](docs/install.md).

**Want a look first?** The [browser demo](https://penny-finance-demo.vercel.app) shows a made-up household with nothing to install. The same on your own machine: `npm run demo`.

<details>
<summary><b>Install with Docker (Windows, Mac, Linux)</b></summary>
<br>

Install [Docker Desktop](https://www.docker.com/products/docker-desktop/), then run:

```bash
# macOS / Linux
curl -fsSL https://raw.githubusercontent.com/Sergey-Bar/Penny/main/install-docker.sh | bash
```

```powershell
# Windows (PowerShell)
irm https://raw.githubusercontent.com/Sergey-Bar/Penny/main/install-docker.ps1 | iex
```

It downloads the newest release into `~/Penny`, builds it, and opens `http://127.0.0.1:41234`. Your data lives in the `penny-data` Docker volume.

To update, run the same command again. It backs up your data first and rolls back if the update fails.

</details>

<details>
<summary><b>Always-on home server with private phone access (Linux + Tailscale)</b></summary>
<br>

Run Penny on a Linux machine that stays on, encrypt the disk with LUKS, and reach it from a phone in your Tailscale tailnet. No domain, no public port, no cloud database.

```bash
git clone --branch vX.Y.Z https://github.com/Sergey-Bar/Penny.git Penny
cd Penny
sudo bash scripts/self-host/install.sh --version vX.Y.Z \
  --host penny.tailnet-name.ts.net --users you@example.com,partner@example.com
```

The script refuses an unencrypted disk, writes `.env` with mode `600`, publishes only `127.0.0.1:41234`, configures `tailscale serve` (never Funnel), and installs daily backup and verify timers. See [docs/self-host-remote.md](docs/self-host-remote.md) for LUKS/TPM, the Tailscale ACL, migration, backups and rollback.

</details>

<details>
<summary><b>Run from source (developers)</b></summary>
<br>

Requires Node.js 22 or newer.

```bash
git clone https://github.com/Sergey-Bar/Penny.git
cd Penny
npm install
npm run dev      # http://127.0.0.1:3000
```

Always-on service, backups, troubleshooting and uninstalling: [docs/install.md](docs/install.md).

</details>

Importing bank files and the pension report: [docs/importing.md](docs/importing.md).

## Privacy

- **Your data stays with you.** Transactions, balances and budgets are kept in one file on your computer.
- **Your bank password is encrypted** (AES-256-GCM) and sent only to the bank's own site, during a sync.
- **Outside connections only if you choose them.** Cloud AI, Telegram and cloud backup are off until you turn them on. With a local Ollama model or no AI, no transaction leaves your computer. The only thing on by default is an update check against GitHub, and you can switch it off.
- **It listens only on `127.0.0.1`**, so only the computer it runs on can reach it.
- **You can check.** All the code is here, and thousands of automated tests run on every change. The exact count comes from CI (the badge at the top), not from a hand-maintained line.

The details: [docs/security.md](docs/security.md).

> [!WARNING]
> Pulling data automatically from a bank's site may violate its terms of service. Penny is for personal use, on your own accounts and your own computer. **Do not run it as a hosted service.**

## FAQ

**Does it work with my bank?** The full list is on the [website](https://sergey-bar.github.io/Penny/en/#coverage). If yours is missing, you can import files.

**Is there a phone app?** Not in the stores. You can open Penny from your phone on your home network, and the Telegram bot keeps you posted when you are out.

**What if my computer dies?** Set up an encrypted backup to a Google Drive, OneDrive, Dropbox or iCloud folder and restore from it.

**Do I need AI?** No. Sorting, budgets and forecasts work without it. AI (Claude, or a local Ollama model) only improves sorting and answers free-form questions.

More answers in the [FAQ](https://sergey-bar.github.io/Penny/en/faq.html) and the [guides](https://sergey-bar.github.io/Penny/en/guides.html).

## Documentation

All docs are in [docs](docs/README.md) (in English). The common ones:

| | |
|---|---|
| [Install and run](docs/install.md) | Every install option, backups, moving machines, troubleshooting |
| [Importing files](docs/importing.md) | Excel and CSV from your bank, and the pension report |
| [Features](docs/features.md) | The full list |
| [Security and privacy](docs/security.md) | What is stored, what leaves the machine, and how it is protected |
| [Connect an AI agent](docs/mcp.md) | A read-only MCP server |
| [Testing](docs/testing.md) | How the project is tested |

## Contributing

Penny is a solo open source project, and anyone is welcome to improve it and add features. No permission needed: open a Pull Request.

**What a PR needs to be merged:**

1. **Green CI.** Tests, type check, lint, formatting and coverage run on every PR, on Windows as well.
2. **New logic comes with a test** (Vitest), and new UI text goes in both `he.json` and `en.json`.
3. **No real data**: no bank data, passwords or screenshots that show them.

To run it locally before you push:

```bash
npx tsc --noEmit && npm run lint && npm run format:check && npm test
```

Most wanted: more banks, AI providers, and tax and pension data with an official source. Details, the code map and every rule: [CONTRIBUTING.en.md](CONTRIBUTING.en.md) (Hebrew: [CONTRIBUTING.md](CONTRIBUTING.md)). Bugs and ideas: [Issues](https://github.com/Sergey-Bar/Penny/issues). Report security problems privately, per [SECURITY.md](SECURITY.md).

What changed in each release: [CHANGELOG.md](CHANGELOG.md).

## License and thanks

MIT. See [LICENSE](LICENSE) and [NOTICE.md](NOTICE.md).

Penny stands on [`israeli-bank-scrapers`](https://github.com/eshaham/israeli-bank-scrapers), without which there would be no bank sync, and on [Next.js](https://nextjs.org/), [`shadcn/ui`](https://ui.shadcn.com/), [`better-sqlite3`](https://github.com/WiseLibs/better-sqlite3), [`next-intl`](https://next-intl.dev/) and [BoopFace](https://github.com/CX-ArtLab/BoopFace) by CX ArtLab.
