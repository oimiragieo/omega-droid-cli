# Installation

1. Node.js 18+.
2. Install Factory Droid CLI:

```bash
# macOS / Linux / WSL
curl -fsSL https://app.factory.ai/cli | sh

# Windows PowerShell
irm https://app.factory.ai/cli/windows | iex

# npm (also supported)
npm install -g droid
```

3. Authenticate:

```bash
export FACTORY_API_KEY=fk-...
# or: interactive `droid` then /login
```

4. Verify:

```bash
node .claude/skills/omega-droid-cli/scripts/verify-setup.mjs
```

Docs: https://docs.factory.ai/cli/getting-started/overview
