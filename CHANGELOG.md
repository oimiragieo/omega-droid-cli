# Changelog

## [Unreleased]

- (none yet)

## 1.0.0 — 2026-08-13

- Initial public release: portable headless skill wrapping Factory `droid exec`.
- Secure-by-default (omit `--auto`); `/sandbox` → `--auto medium` (safe agentic, not yolo).
- Auth-aware `verify-setup` (FACTORY_API_KEY or one-turn probe); WSL→Windows powershell bridge; `DROID_CMD` override; opt-in `ASK_DROID_ALLOW_NPX` ENOENT-only.
- Model docs stamped against Droid 0.175.0; reject `--auto` + `--skip-permissions-unsafe`.
- Council-approved design (APPROVE WITH MUST-FIXES) baked into harness.
