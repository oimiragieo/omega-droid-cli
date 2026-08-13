# Omega Droid CLI

> Portable headless skill for running Factory **Droid** CLI (`droid exec`) from Claude Code, Cursor, Codex, Antigravity, and VS Code — no MCP server required.

A zero-dependency Node.js wrapper that lets any agent platform invoke **Factory Droid** in non-interactive mode. Copy one folder into your project, run one verification step, and every supported agent surface can call Droid headlessly for analysis, brainstorming, and controlled agentic work.

## Features

- **Headless execution** — runs `droid exec -o text "…"` non-interactively
- **Secure by default** — omits `--auto` (read-only) unless you opt in
- **Safe agentic mode** — `--auto medium` / `/sandbox` for local edits/tests (not yolo)
- **Cross-platform** — Windows (`cmd.exe` + `%`-escaping), WSL (Windows powershell bridge for auth), Unix
- **Auth-aware verify** — one-turn probe or `FACTORY_API_KEY` (not `--version` alone)
- **Multi-model** — forwards `-m` / `-r` to Droid’s live catalog
- **Timeout control** — wrapper `--timeout-ms` with exit `124`; kills process tree
- **Zero runtime dependencies** — pure Node.js stdlib

## Prerequisites

| Requirement | Install                                                                                                                              |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Node.js 18+ | [nodejs.org](https://nodejs.org)                                                                                                     |
| Droid CLI   | `curl -fsSL https://app.factory.ai/cli \| sh` · Windows: `irm https://app.factory.ai/cli/windows \| iex` · or `npm install -g droid` |
| Auth        | `export FACTORY_API_KEY=fk-...` or interactive `droid` → `/login`                                                                    |

## Quick Start

```bash
# Install skill into your project
cp -r .claude /path/to/your-project/

cd /path/to/your-project
node .claude/skills/omega-droid-cli/scripts/verify-setup.mjs

# Read-only analysis (default)
node .claude/skills/omega-droid-cli/scripts/ask-droid.mjs "Summarize this repository in three bullets"

# Safe agentic edits / tests
node .claude/skills/omega-droid-cli/scripts/ask-droid.mjs "Fix typos in README.md" --auto medium
```

## CLI Reference

```
node .claude/skills/omega-droid-cli/scripts/ask-droid.mjs "PROMPT" [OPTIONS]
```

| Option                      | Description                                                                                     |
| --------------------------- | ----------------------------------------------------------------------------------------------- |
| `--model` / `-m`            | Model ID from `droid exec --help` (e.g. `auto`, `claude-opus-4-8`, `glm-5.2`, `kimi-k2.7-code`) |
| `--reasoning-effort` / `-r` | Reasoning effort (model-dependent)                                                              |
| `--auto low\|medium\|high`  | Autonomy tier. **Default: omit = read-only**                                                    |
| `--json`                    | `-o json`                                                                                       |
| `--use-spec`                | Spec mode                                                                                       |
| `--skip-permissions-unsafe` | Bypass all permission checks (dangerous; cannot combine with `--auto`)                          |
| `--timeout-ms N`            | Abort after N ms (exit `124`)                                                                   |

### Autonomy (important)

| Mode                        | Meaning                                                             |
| --------------------------- | ------------------------------------------------------------------- |
| _(default)_                 | Read-only — analysis/planning                                       |
| `--auto low`                | Safe local file edits                                               |
| `--auto medium`             | Dev ops (install/build/test/commit); **slash `/sandbox` uses this** |
| `--auto high`               | Higher-risk automation (push/deploy)                                |
| `--skip-permissions-unsafe` | Isolated environments only                                          |

`/sandbox` is **not** Cursor `--yolo` parity — it is **safe agentic** (`--auto medium`).

### Model notes

Catalog checked **2026-08-13** against Windows Droid **`0.175.0`**. Always re-run:

```bash
droid exec --help   # see "Available Models"
```

Examples (verify before scripting): `auto`, `claude-opus-4-8` (Factory default), `claude-sonnet-5`, `gpt-5.5`, `gemini-3.5-flash`, `glm-5.2`, `kimi-k2.7-code`, `minimax-m3`, `deepseek-v4-pro`, `grok-4.5`.

## Configuration

| Variable                       | Meaning                                            |
| ------------------------------ | -------------------------------------------------- |
| `FACTORY_API_KEY`              | Portable auth (recommended for CI/WSL)             |
| `DROID_CMD` / `DROID_CMD_PATH` | Absolute path or command override                  |
| `ASK_DROID_WINDOWS_BRIDGE=0`   | Disable WSL→Windows powershell bridge              |
| `ASK_DROID_ALLOW_NPX=1`        | Opt-in `npx -y droid` **only on binary-not-found** |
| `ASK_DROID_SKIP_AUTH_PROBE=1`  | Skip live auth turn in verify-setup                |
| `ASK_DROID_MAX_STDIN_BYTES`    | Stdin size cap (default 50 MB)                     |

### WSL note

WSL’s `~/.local/bin/droid` often lacks the Windows auth store (`%USERPROFILE%\.factory\`). This wrapper prefers a **powershell bridge** to Windows `droid` on WSL, or set `FACTORY_API_KEY` / `DROID_CMD`.

## Slash Commands (Claude Code)

| Command              | Behavior                       |
| -------------------- | ------------------------------ |
| `/analyze`           | Read-only ask-droid            |
| `/sandbox`           | `--auto medium` (safe agentic) |
| `/brainstorm`        | Ideation (read-only)           |
| `/omega-droid`       | Generic entry                  |
| `/omega-droid-setup` | verify-setup                   |

## Development

```bash
npm install
npm test
npm run test:ci
```

## Resources

- [Droid Exec (headless)](https://docs.factory.ai/cli/droid-exec/overview)
- [Droid CLI overview](https://docs.factory.ai/cli/getting-started/overview)
- [CLI reference](https://docs.factory.ai/reference/cli-reference)
- [Settings (`~/.factory/settings.json`)](https://docs.factory.ai/cli/configuration/settings)

## License

[MIT License (Non-Commercial)](LICENSE). Unofficial third-party tool — not affiliated with Factory.ai.
