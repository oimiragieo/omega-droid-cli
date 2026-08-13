---
description: Run Factory Droid headless (read-only by default)
argument-hint: '[prompt]'
allowed-tools: Bash, Read
---

```bash
node .claude/skills/omega-droid-cli/scripts/ask-droid.mjs "PROMPT"
```

Optional: `--model MODEL`, `-r EFFORT`, `--auto low|medium|high`, `--json`, `--use-spec`, `--timeout-ms N`.
