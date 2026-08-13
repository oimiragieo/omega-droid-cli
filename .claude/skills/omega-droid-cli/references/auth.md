# Authentication

Factory Droid supports API keys and interactive login.

## API key (CI / WSL / portable)

Generate a key at [Factory API keys](https://app.factory.ai/settings/api-keys):

```bash
export FACTORY_API_KEY=fk-...
```

`verify-setup.mjs` treats a non-empty `FACTORY_API_KEY` as authenticated.

## Interactive login

```bash
droid
# then /login inside the TUI
```

Credentials are stored under `~/.factory/` (Windows: `%USERPROFILE%\.factory\`).

## WSL caveat

WSL binaries often do **not** see the Windows auth store. Prefer `FACTORY_API_KEY`, set `DROID_CMD` to a Windows binary, or rely on this wrapper’s default powershell bridge on WSL.
