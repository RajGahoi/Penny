<div align="center">

# Penny

**All of your household's money in one place, on your own computer.**

[![Release](https://img.shields.io/github/v/release/Sergey-Bar/Penny?style=flat-square&color=5541cc)](https://github.com/Sergey-Bar/Penny/releases/latest)
[![Downloads](https://img.shields.io/github/downloads/Sergey-Bar/Penny/total?style=flat-square&color=2ea44f&label=downloads)](https://github.com/Sergey-Bar/Penny/releases)
[![CI](https://img.shields.io/github/actions/workflow/status/Sergey-Bar/Penny/ci.yml?branch=main&style=flat-square&label=tests)](https://github.com/Sergey-Bar/Penny/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=flat-square)](LICENSE)

[**Download**](https://github.com/Sergey-Bar/Penny/releases/latest) · [Try it in your browser](https://penny-finance-demo.vercel.app) · [Website](https://sergey-bar.github.io/Penny/en/) · [עברית](README.md)

![Penny's home screen with a sample household](website/demo/en/home.webp)

</div>

Penny connects to your Israeli bank and credit cards, pulls your transactions every day and sorts them for you. Open it and you see what came in, what went out, what will be left at the end of the month, and how your pension is doing.

It installs like any other program. There is no sign-up, no subscription, and no server your data is sent to. Free and open source, Hebrew first with a full English interface.

## What it does

| | |
|---|---|
| **Pulls transactions for you** | 18 Israeli banks and card companies, synced daily. Anything else comes in from an Excel or CSV file. |
| **Sorts them** | Recognizes Israeli merchants and remembers your rules. Works without AI too. |
| **Budget and forecast** | What is left in each category, which charges are still coming, and the balance after them. |
| **Pension and investments** | Balances from 8 pension funds and investment houses, your fees against the market, and net worth over time. |
| **Finds money you are losing** | High management fees, duplicate insurance, bank fees and a tax refund you may be owed, as one yearly figure. |
| **Keeps you posted on Telegram** | A summary three times a week, new spending, and a reminder before charges. |

There are also 25+ calculators (mortgage, tax credit points, rent vs. buy), household profiles, phone access on your home network, and a connection for AI agents. The full list is on the [website](https://sergey-bar.github.io/Penny/en/features.html) and in [docs/features.md](docs/features.md).

<div align="center">

| Budget | Transactions |
|:---:|:---:|
| ![Budget by category](website/demo/en/budget.webp) | ![Transactions from every account](website/demo/en/transactions.webp) |

</div>

## Install

1. Download the installer for Windows or Mac from the [latest release](https://github.com/Sergey-Bar/Penny/releases/latest) and run it.
2. Connect a bank or credit card, or drop in a file you downloaded from the bank.
3. That's it. From here your transactions update every day.

On Windows the app updates itself.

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

From source and troubleshooting: [docs/install.md](docs/install.md). Importing files and the pension report: [docs/importing.md](docs/importing.md).

## Privacy

- **Your data stays with you.** Transactions, balances and budgets are kept in one file on your computer.
- **Your bank password is encrypted** (AES-256-GCM) and sent only to the bank's own site, during a sync.
- **Outside connections only if you choose them.** Cloud AI, Telegram and cloud backup are off until you turn them on. With a local Ollama model or no AI, no transaction leaves your computer. The only thing on by default is an update check against GitHub, and you can switch it off.
- **You can check.** All the code is here, and 1,200+ automated tests run on every change.

The details: [docs/security.md](docs/security.md).

> [!WARNING]
> Pulling data automatically from a bank's site may violate its terms of service. Penny is for personal use, on your own accounts and your own computer. **Do not run it as a hosted service.**

## Questions

**Does it work with my bank?** The full list is on the [website](https://sergey-bar.github.io/Penny/en/#coverage). If yours is missing, you can import files.

**Is there a phone app?** Not in the stores. You can open Penny from your phone on your home network, and the Telegram bot keeps you posted when you are out.

**What if my computer dies?** Set up an encrypted backup to a Google Drive, OneDrive, Dropbox or iCloud folder and restore from it.

More answers in the [FAQ](https://sergey-bar.github.io/Penny/en/faq.html) and the [guides](https://sergey-bar.github.io/Penny/en/guides.html).

## Want to help?

Bugs and ideas: [Issues](https://github.com/Sergey-Bar/Penny/issues). Code: [CONTRIBUTING.md](CONTRIBUTING.md). Most wanted are more banks, AI providers, and Israeli tax data with an official source. Report security problems privately, per [SECURITY.md](SECURITY.md).

What changed in each release: [CHANGELOG.md](CHANGELOG.md).

## License and thanks

MIT. See [LICENSE](LICENSE) and [NOTICE.md](NOTICE.md).

Penny stands on [`israeli-bank-scrapers`](https://github.com/eshaham/israeli-bank-scrapers), without which there would be no bank sync, and on [Next.js](https://nextjs.org/), [`shadcn/ui`](https://ui.shadcn.com/), [`better-sqlite3`](https://github.com/WiseLibs/better-sqlite3), [`next-intl`](https://next-intl.dev/) and [BoopFace](https://github.com/CX-ArtLab/BoopFace) by CX ArtLab.
