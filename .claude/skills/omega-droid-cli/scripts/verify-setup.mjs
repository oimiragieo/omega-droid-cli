#!/usr/bin/env node
/**
 * Verify omega-droid-cli headless setup: Node, Droid CLI, and auth.
 * Uses the same binary resolution order as ask-droid.mjs.
 * Auth check: FACTORY_API_KEY set OR a real one-turn probe (not --version / --list-tools alone).
 * Exit 0 if all OK, 1 otherwise.
 *
 * Env:
 *   ASK_DROID_SKIP_AUTH_PROBE=1 — skip the live turn (CI without secrets)
 *   ASK_DROID_PROBE_MODEL — model for the probe (default glm-5.2)
 */
import { execFileSync, spawnSync } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';
import { buildDroidArgs, getExecutables, isWsl } from './ask-droid.mjs';

const MIN_NODE_MAJOR = 18;
const INSTALL_HINT =
  'Install Droid CLI: curl -fsSL https://app.factory.ai/cli | sh  (Windows: irm https://app.factory.ai/cli/windows | iex). Or: npm install -g droid';

function checkNode() {
  const major = Number.parseInt(process.version.slice(1).split('.')[0], 10);
  if (major >= MIN_NODE_MAJOR) return { ok: true };
  return { ok: false, message: `Node ${MIN_NODE_MAJOR}+ required; current: ${process.version}` };
}

function tryVersion(candidate) {
  try {
    if (candidate.executable === 'powershell.exe') {
      const r = spawnSync('powershell.exe', ['-NoProfile', '-Command', '& droid --version'], {
        encoding: 'utf8',
        timeout: 15000,
      });
      if (r.status === 0 && (r.stdout || '').trim()) {
        return {
          ok: true,
          how: 'powershell droid',
          version: (r.stdout || '').trim().split('\n')[0],
        };
      }
      return { ok: false };
    }
    if (candidate.executable === 'cmd.exe') {
      const overrideIdx = candidate.args.indexOf('/c');
      const after = overrideIdx >= 0 ? candidate.args.slice(overrideIdx + 1) : [];
      const bin = after[0] === 'npx' ? null : after[0] || 'droid';
      const cmd =
        after[0] === 'npx'
          ? ['/d', '/s', '/c', 'npx', '-y', 'droid', '--version']
          : ['/d', '/s', '/c', bin || 'droid', '--version'];
      const r = spawnSync('cmd.exe', cmd, { encoding: 'utf8', timeout: 20000 });
      if (r.status === 0 && (r.stdout || '').trim()) {
        return {
          ok: true,
          how: after[0] === 'npx' ? 'npx droid' : `cmd ${bin || 'droid'}`,
          version: (r.stdout || '').trim().split('\n')[0],
        };
      }
      return { ok: false };
    }
    const out = execFileSync(candidate.executable, ['--version'], {
      encoding: 'utf8',
      timeout: 10000,
    });
    return { ok: true, how: candidate.executable, version: out.trim().split('\n')[0] };
  } catch {
    return { ok: false };
  }
}

function checkDroidCLI() {
  const probeArgs = buildDroidArgs({
    prompt: 'ping',
    model: '',
    reasoningEffort: '',
    auto: '',
    outputJson: false,
    useSpec: false,
    skipPermissionsUnsafe: false,
  });
  const candidates = getExecutables(probeArgs, process.platform === 'win32');
  for (const candidate of candidates) {
    if (candidate.npxFallback && process.env.ASK_DROID_ALLOW_NPX !== '1') continue;
    const ver = tryVersion(candidate);
    if (ver.ok) return { ...ver, candidate };
  }
  return { ok: false, message: `Droid CLI not found. ${INSTALL_HINT}` };
}

function probeAuthTurn() {
  const token = 'DROID_SETUP_OK';
  const prompt = `Respond with exactly ${token} and nothing else.`;
  const cliArgs = buildDroidArgs({
    prompt,
    model: process.env.ASK_DROID_PROBE_MODEL || 'glm-5.2',
    reasoningEffort: 'off',
    auto: '',
    outputJson: false,
    useSpec: false,
    skipPermissionsUnsafe: false,
  });
  const candidates = getExecutables(cliArgs, process.platform === 'win32');
  const use = candidates.find((c) => !c.npxFallback) || candidates[0];
  if (!use) return { ok: false, message: 'No spawn candidate for auth probe' };

  const result = spawnSync(use.executable, use.args, {
    encoding: 'utf8',
    timeout: 90000,
    env: process.env,
  });

  const combined = [result.stdout, result.stderr].filter(Boolean).join('\n');
  if (/authentication failed|FACTORY_API_KEY|please log in/i.test(combined)) {
    return {
      ok: false,
      message:
        'Auth probe failed. Set FACTORY_API_KEY or run interactive droid → /login. ' +
        (isWsl()
          ? 'WSL tip: prefer FACTORY_API_KEY or DROID_CMD to the Windows-authenticated binary.'
          : ''),
    };
  }
  if (result.error && result.error.code === 'ENOENT') {
    return { ok: false, message: 'Auth probe binary not found' };
  }
  if (result.status !== 0) {
    if (combined.trim()) {
      return {
        ok: true,
        detail: `probe exited ${result.status} (non-auth); binary reachable`,
      };
    }
    return { ok: false, message: `Auth probe failed with empty output (exit ${result.status})` };
  }
  if (combined.trim().length > 0) {
    return { ok: true, detail: 'one-turn probe OK' };
  }
  return { ok: false, message: 'Auth probe returned empty output' };
}

function checkAuth() {
  if (process.env.FACTORY_API_KEY && process.env.FACTORY_API_KEY.trim()) {
    return { ok: true, detail: 'FACTORY_API_KEY is set' };
  }
  return probeAuthTurn();
}

function main() {
  const report = [];
  let allOk = true;

  const nodeResult = checkNode();
  if (nodeResult.ok) {
    report.push('OK Node: ' + process.version);
  } else {
    report.push('MISSING Node: ' + nodeResult.message);
    allOk = false;
  }

  const droidResult = checkDroidCLI();
  if (droidResult.ok) {
    report.push(
      `OK Droid CLI: ${droidResult.how || 'found'}${droidResult.version ? ` (${droidResult.version})` : ''}`
    );
  } else {
    report.push('MISSING Droid CLI: ' + droidResult.message);
    allOk = false;
  }

  if (droidResult.ok) {
    if (process.env.ASK_DROID_SKIP_AUTH_PROBE === '1') {
      report.push('SKIP Auth probe (ASK_DROID_SKIP_AUTH_PROBE=1)');
    } else {
      const authResult = checkAuth();
      if (authResult.ok) {
        report.push('OK Droid auth: ' + (authResult.detail || 'ok'));
      } else {
        report.push('MISSING Droid auth: ' + authResult.message);
        allOk = false;
      }
    }
  }

  if (isWsl()) {
    report.push(
      'Note: WSL detected — Windows-authenticated droid is preferred via powershell bridge unless FACTORY_API_KEY/DROID_CMD is set.'
    );
  }

  report.push('Headless mode: use scripts/ask-droid.mjs (wraps `droid exec`).');
  report.push('Models: run `droid exec --help` and read Available Models for this build.');

  console.log(report.join('\n'));
  process.exit(allOk ? 0 : 1);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
