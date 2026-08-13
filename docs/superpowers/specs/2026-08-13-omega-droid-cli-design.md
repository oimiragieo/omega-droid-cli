# Design: omega-droid-cli

Date: 2026-08-13  
Status: Approved (thinktank APPROVE WITH MUST-FIXES → must-fixes implemented)

## Goal

Public portable skill repo at `C:\dev\projects\omega-droid-cli` / `oimiragieo/omega-droid-cli`, same concept as omega-cursor/claude/gemini-cli, wrapping Factory `droid exec`.

## Approach

Adapt omega-cursor-cli skeleton; rewire to `droid exec`.

## Must-fixes (council)

1. Binary/auth resolution in code (`DROID_CMD`, WSL powershell bridge, FACTORY_API_KEY)
2. verify-setup = same resolver + real one-turn probe
3. Windows cmd.exe + %-escape
4. Reject `--auto` + `--skip-permissions-unsafe`
5. Timeout kills process tree; never background droid
6. Version-stamped full Factory catalog (no operator China-only policy)
7. `/sandbox` → `--auto medium`, labeled safe agentic
8. npm fallback opt-in ENOENT-only (`ASK_DROID_ALLOW_NPX=1`)

## Out of scope v1

Mission-mode driver, stream-jsonrpc multi-turn client.
