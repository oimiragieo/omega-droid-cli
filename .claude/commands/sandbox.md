---
description: Run Droid with --auto medium (safe agentic, not yolo)
argument-hint: '[prompt]'
allowed-tools: Bash, Read
---

```bash
node .claude/skills/omega-droid-cli/scripts/ask-droid.mjs "PROMPT" --auto medium
```

This is **safe agentic** autonomy (local edits/tests/commits; blocks push/sudo).  
It is **not** Cursor `--yolo` / `--skip-permissions-unsafe`. For higher risk use `--auto high` explicitly.
