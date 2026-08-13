# Droid CLI reference

Wrapper invokes:

```bash
droid exec -o text|json [flags] "PROMPT"
```

## Models

Catalog changes by build. Checked **2026-08-13** against Droid **0.175.0**:

| Use case        | Example ID                                                   |
| --------------- | ------------------------------------------------------------ |
| Factory default | `claude-opus-4-8`                                            |
| Auto            | `auto`                                                       |
| Sonnet          | `claude-sonnet-5`                                            |
| GPT             | `gpt-5.5` / `gpt-5.6-sol`                                    |
| Gemini          | `gemini-3.5-flash`                                           |
| Droid Core      | `glm-5.2`, `kimi-k2.7-code`, `minimax-m3`, `deepseek-v4-pro` |
| xAI             | `grok-4.5`                                                   |

Re-dump: `droid exec --help` → Available Models.

## Autonomy

Default read-only. `--auto medium` = safe agentic. `--skip-permissions-unsafe` = isolated only.

## Settings

Personal config: `~/.factory/settings.json` — https://docs.factory.ai/cli/configuration/settings
