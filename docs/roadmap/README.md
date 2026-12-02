# Roadmap docs

This folder holds the working documents behind [ROADMAP.md](../../ROADMAP.md) (English, canonical) and [ROADMAP.he.md](../../ROADMAP.he.md) (Hebrew translation).

| File | Use it for |
|---|---|
| [roadmap.json](roadmap.json) | Local source of truth: 84 items with status, priority, size, release and GitHub links |
| [board.html](board.html) | Offline interactive board. Open it locally, no server and no account |
| [BOARD.md](BOARD.md) | Markdown board generated from `roadmap.json` |
| [tools/build-board.mjs](tools/build-board.mjs) | Regenerate `BOARD.md` and `board.html` |
| [LIFE-STAGES.md](LIFE-STAGES.md) | 12 life stages, 100 gaps, market parity and 14 life-stage epics |
| [ENGINEERING.md](ENGINEERING.md) | Backend, frontend, data, security, performance, testing, release and 16 engineering epics |
| [FEATURES.he.md](FEATURES.he.md) | The 29 foundational epics in Hebrew, with steps and tests |
| [FEATURES.en.md](FEATURES.en.md) | The 29 foundational epics in English |
| [ISSUE-PROJECTS.md](ISSUE-PROJECTS.md) | Labels, fields, views, automation and cadence |
| [CONTRIBUTOR-PLAYBOOK.md](CONTRIBUTOR-PLAYBOOK.md) | From fork to merged PR, in Hebrew and English |
| [GOOD-FIRST-ISSUES.md](GOOD-FIRST-ISSUES.md) | 24 concrete starter tasks |
| [FEATURE-SPEC-TEMPLATE.md](FEATURE-SPEC-TEMPLATE.md) | Copy this for a large epic |

## The one-minute version

1. **`roadmap.json`** is the local source of truth.
2. **`board.html`** is the local view. It works offline.
3. **GitHub Issues and Projects** are the public mirror.
4. **The roadmap** is the story.
5. **One epic** is a parent issue with 2-4 child issues.
6. **One child issue** is one PR. **One PR** is one concern.

## First time here

- Want the local board? Open [board.html](board.html) in a browser.
- Want to help in 15 minutes? Open [GOOD-FIRST-ISSUES.md](GOOD-FIRST-ISSUES.md).
- Want to understand the system? Open [ISSUE-PROJECTS.md](ISSUE-PROJECTS.md).
- Want the full life-stage map? Open [LIFE-STAGES.md](LIFE-STAGES.md).
- Want the engineering and quality gaps? Open [ENGINEERING.md](ENGINEERING.md).
- Want to build a foundational feature? Open [FEATURES.he.md](FEATURES.he.md) or [FEATURES.en.md](FEATURES.en.md).
- Want to set up your machine? Open [CONTRIBUTOR-PLAYBOOK.md](CONTRIBUTOR-PLAYBOOK.md).

## Maintenance rule

Edit `roadmap.json`, then run:

```bash
node docs/roadmap/tools/build-board.mjs
```

Commit the JSON, `BOARD.md` and `board.html`. Mirror to GitHub Issues and the Project when the API is available. The local board never needs a licence, an API key or a network connection.
