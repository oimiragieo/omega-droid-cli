---
name: omega-droid-cli
description: Use when the user asks to run Factory Droid CLI headless from an agent workflow (analysis, brainstorming, second opinion, scripted CLI output). Trigger on "ask droid", "run droid headless", "droid exec", or "brainstorm with droid".
---

# Omega Droid CLI

Headless wrapper for Factory Droid (`droid exec`) — no MCP required.

## Run

```bash
node .claude/skills/omega-droid-cli/scripts/ask-droid.mjs "USER_PROMPT"
```

Options:

- `--model` / `-m` — from `droid exec --help` Available Models
- `--reasoning-effort` / `-r`
- `--auto low|medium|high` — default **omit** (read-only)
- `--json` → `-o json`
- `--use-spec`
- `--skip-permissions-unsafe` (dangerous; cannot combine with `--auto`)
- `--timeout-ms N`

## Setup

```bash
node .claude/skills/omega-droid-cli/scripts/verify-setup.mjs
```

Install: `curl -fsSL https://app.factory.ai/cli | sh`  
Auth: `FACTORY_API_KEY` or `droid` → `/login`  
WSL: prefer `FACTORY_API_KEY` or Windows bridge (default).

References: `references/headless.md`, `references/droid.md`, `references/installation.md`, `references/auth.md`
