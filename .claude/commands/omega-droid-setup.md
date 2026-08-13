---
description: Verify omega-droid-cli setup (Node + Droid CLI + auth)
allowed-tools: Bash, Read
---

```bash
node .claude/skills/omega-droid-cli/scripts/verify-setup.mjs
```

If missing CLI:

```bash
curl -fsSL https://app.factory.ai/cli | sh
# Windows: irm https://app.factory.ai/cli/windows | iex
```

Auth: `export FACTORY_API_KEY=fk-...` or `droid` → `/login`.
