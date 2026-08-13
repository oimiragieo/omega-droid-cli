# Copy and run

From this repo root into a target project:

```bash
cp -r .claude /path/to/your-project/
cd /path/to/your-project
node .claude/skills/omega-droid-cli/scripts/verify-setup.mjs
node .claude/skills/omega-droid-cli/scripts/ask-droid.mjs "Summarize this repo"
```

Optional shims: also copy `.cursor/`, `.agent/`, `.agents/`, `.vscode/` if you use those surfaces.
