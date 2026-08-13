# Headless Droid Exec

```bash
node .claude/skills/omega-droid-cli/scripts/ask-droid.mjs "PROMPT"
```

Direct equivalent:

```bash
droid exec -o text "PROMPT"
```

## Options

- `--model` / `-m`, `--reasoning-effort` / `-r`
- `--auto low|medium|high` — default omit = read-only
- `--json`, `--use-spec`, `--skip-permissions-unsafe`, `--timeout-ms`

Official: https://docs.factory.ai/cli/droid-exec/overview
