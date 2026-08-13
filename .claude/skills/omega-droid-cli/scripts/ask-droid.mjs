#!/usr/bin/env node
/**
 * Headless Factory Droid CLI wrapper.
 * Usage:
 *   node ask-droid.mjs "prompt" [--model MODEL] [-r EFFORT] [--auto low|medium|high] [--json] [--use-spec] [--skip-permissions-unsafe] [--timeout-ms N]
 *   echo "prompt" | node ask-droid.mjs [options]
 *
 * Maps to: droid exec …
 * Default autonomy: omit --auto (read-only). /sandbox slash command uses --auto medium.
 */
import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';
import { createInterface } from 'readline';
import { fileURLToPath } from 'url';
import { assertNonEmptyPrompt, parseCliArgs } from './parse-args.mjs';

const USAGE =
  'Usage: node ask-droid.mjs "prompt" [--model MODEL] [-r EFFORT] [--auto low|medium|high] [--json] [--use-spec] [--skip-permissions-unsafe] [--timeout-ms N]\n' +
  '       echo "prompt" | node ask-droid.mjs [options]\n' +
  'Notes: wraps `droid exec`; default is read-only (no --auto).\n' +
  '       --json → -o json; --auto medium is safe agentic (not yolo / skip-permissions).\n' +
  '       --skip-permissions-unsafe is dangerous and cannot combine with --auto.\n' +
  'Install: curl -fsSL https://app.factory.ai/cli | sh  (Windows: irm https://app.factory.ai/cli/windows | iex)\n' +
  'Auth: export FACTORY_API_KEY=fk-...  or interactive `droid` → /login\n' +
  'Models: run `droid exec --help` and read Available Models (catalog changes by build).\n' +
  'Env: DROID_CMD override; ASK_DROID_ALLOW_NPX=1 for ENOENT-only npm fallback;\n' +
  '     ASK_DROID_WINDOWS_BRIDGE=0 disables WSL→Windows powershell bridge.\n' +
  'Exit codes: 0 success, 1 error, 124 timeout';

const MAX_STDIN_BYTES_DEFAULT = 50 * 1024 * 1024;
const MAX_STDIN_BYTES = Number.parseInt(process.env.ASK_DROID_MAX_STDIN_BYTES, 10);
const EFFECTIVE_MAX_STDIN_BYTES =
  Number.isInteger(MAX_STDIN_BYTES) && MAX_STDIN_BYTES > 0
    ? MAX_STDIN_BYTES
    : MAX_STDIN_BYTES_DEFAULT;

const INSUFFICIENT_PERMISSION_RE = /insufficient permission to proceed|re-run with --auto/i;
const AUTH_FAILED_RE = /authentication failed|FACTORY_API_KEY|please log in/i;

export function buildDroidArgs({
  prompt,
  model,
  reasoningEffort,
  auto,
  outputJson,
  useSpec,
  skipPermissionsUnsafe,
}) {
  const cliArgs = ['exec', '-o', outputJson ? 'json' : 'text'];
  if (auto) cliArgs.push('--auto', auto);
  if (skipPermissionsUnsafe) cliArgs.push('--skip-permissions-unsafe');
  if (useSpec) cliArgs.push('--use-spec');
  if (model) cliArgs.push('-m', model);
  if (reasoningEffort) cliArgs.push('-r', reasoningEffort);
  cliArgs.push(prompt.trim());
  return cliArgs;
}

/** Escape percent signs for cmd.exe. */
export function escapeCmdExeArg(s) {
  return s.replace(/%/g, '%%');
}

/** Escape a string for inclusion inside PowerShell single quotes. */
export function escapePowerShellSingleQuoted(s) {
  return s.replace(/'/g, "''");
}

export function isWsl(env = process.env) {
  if (env.ASK_DROID_FORCE_WSL === '1') return true;
  if (env.WSL_DISTRO_NAME) return true;
  try {
    return fs.readFileSync('/proc/version', 'utf8').toLowerCase().includes('microsoft');
  } catch {
    return false;
  }
}

/**
 * Build spawn candidates.
 * Order: DROID_CMD → (WSL) Windows powershell bridge → native droid → opt-in npx.
 */
export function getExecutables(cliArgs, isWin, env = process.env) {
  const allowNpx = env.ASK_DROID_ALLOW_NPX === '1';
  const bridgeOff = env.ASK_DROID_WINDOWS_BRIDGE === '0';
  const override = (env.DROID_CMD || env.DROID_CMD_PATH || '').trim();
  const candidates = [];

  if (override) {
    if (isWin) {
      const safe = [...cliArgs.slice(0, -1), escapeCmdExeArg(cliArgs[cliArgs.length - 1])];
      candidates.push({
        executable: 'cmd.exe',
        args: ['/d', '/s', '/c', override, ...safe],
        notFoundPattern: /not recognized as an internal or external command/i,
      });
    } else {
      candidates.push({ executable: override, args: cliArgs });
    }
  }

  if (!isWin && !bridgeOff && isWsl(env)) {
    // Auth-bearing Windows droid via PowerShell (use-droid receipt).
    const psArgs = cliArgs.map((a) => `'${escapePowerShellSingleQuoted(a)}'`).join(', ');
    const command = `& droid @(${psArgs})`;
    candidates.push({
      executable: 'powershell.exe',
      args: ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', command],
      notFoundPattern: /not recognized|CommandNotFoundException/i,
    });
  }

  if (isWin) {
    const safe = [...cliArgs.slice(0, -1), escapeCmdExeArg(cliArgs[cliArgs.length - 1])];
    candidates.push({
      executable: 'cmd.exe',
      args: ['/d', '/s', '/c', 'droid', ...safe],
      notFoundPattern: /not recognized as an internal or external command/i,
    });
  } else {
    candidates.push({ executable: 'droid', args: cliArgs });
  }

  if (allowNpx) {
    if (isWin) {
      const safe = [...cliArgs.slice(0, -1), escapeCmdExeArg(cliArgs[cliArgs.length - 1])];
      candidates.push({
        executable: 'cmd.exe',
        args: ['/d', '/s', '/c', 'npx', '-y', 'droid', ...safe],
        notFoundPattern: /not recognized as an internal or external command/i,
        npxFallback: true,
      });
    } else {
      candidates.push({
        executable: 'npx',
        args: ['-y', 'droid', ...cliArgs],
        npxFallback: true,
      });
    }
  }

  return candidates;
}

function runCandidate(candidate, runOptions, timeoutMs) {
  return new Promise((resolve) => {
    let proc;
    try {
      const spawnOpts =
        process.platform === 'win32' ? runOptions : { ...runOptions, detached: true };
      proc = spawn(candidate.executable, candidate.args, spawnOpts);
    } catch (err) {
      if (err && (err.code === 'ENOENT' || err.code === 'EINVAL')) {
        resolve({ enoent: true });
        return;
      }
      resolve({
        code: 1,
        stdout: '',
        stderr: `Failed to start ${candidate.executable}: ${err && err.message ? err.message : String(err)}`,
        timedOut: false,
      });
      return;
    }
    let stdout = '';
    let stderr = '';
    let timedOut = false;
    let killPromise = null;
    let settled = false;

    function finish(value) {
      if (settled) return;
      settled = true;
      resolve(value);
    }

    proc.stdout.setEncoding('utf8');
    proc.stderr.setEncoding('utf8');
    proc.stdout.on('data', (chunk) => {
      stdout += chunk;
    });
    proc.stderr.on('data', (chunk) => {
      stderr += chunk;
    });

    if (timeoutMs > 0) {
      setTimeout(() => {
        timedOut = true;
        if (process.platform === 'win32') {
          killPromise = new Promise((done) => {
            if (!proc.pid) {
              done();
              return;
            }
            const killer = spawn('taskkill', ['/F', '/T', '/PID', String(proc.pid)], {
              stdio: 'ignore',
            });
            killer.on('error', () => done());
            killer.on('close', () => done());
          });
        } else {
          try {
            process.kill(-proc.pid, 'SIGKILL');
          } catch {
            proc.kill('SIGKILL');
          }
        }
      }, timeoutMs);
    }

    proc.on('error', (err) => {
      if (err && err.code === 'ENOENT') {
        finish({ enoent: true });
        return;
      }
      finish({
        code: 1,
        stdout,
        stderr:
          (stderr ? stderr + '\n' : '') + `Failed to run ${candidate.executable}: ${err.message}`,
        timedOut,
      });
    });

    proc.on('close', (code) => {
      if (killPromise) {
        killPromise.finally(() => {
          finish({ code: code ?? 1, stdout, stderr, timedOut });
        });
        return;
      }
      finish({ code: code ?? 1, stdout, stderr, timedOut });
    });
  });
}

async function runWithFallback(candidates, runOptions, timeoutMs) {
  for (const candidate of candidates) {
    const result = await runCandidate(candidate, runOptions, timeoutMs);
    if (result.enoent) continue;
    const combined = [result.stderr, result.stdout].filter(Boolean).join('\n');
    if (
      result.code !== 0 &&
      candidate.notFoundPattern &&
      candidate.notFoundPattern.test(combined)
    ) {
      continue;
    }
    // Never fall through to npx on auth failures — only ENOENT path reaches npx.
    if (result.code !== 0 && AUTH_FAILED_RE.test(combined) && candidate.npxFallback) {
      continue;
    }
    return result;
  }
  return {
    code: 1,
    stdout: '',
    stderr:
      'Droid CLI not found on PATH. Install: curl -fsSL https://app.factory.ai/cli | sh\n' +
      'Or set DROID_CMD to an absolute binary. WSL users: set FACTORY_API_KEY or use the Windows bridge.',
    timedOut: false,
  };
}

function printFailure(stderr, stdout, timedOut) {
  const combined = [stderr, stdout].filter(Boolean).join('\n').trim();
  if (timedOut) {
    const msg =
      'Droid request timed out. Try a shorter prompt or set a larger timeout with --timeout-ms.';
    console.error(combined ? `${msg}\n\nPartial Output:\n${combined}` : msg);
    return;
  }
  if (INSUFFICIENT_PERMISSION_RE.test(combined)) {
    console.error(combined);
    console.error(
      '\nHint: default is read-only. Re-run with --auto medium (safe agentic) or --auto high. ' +
        '--skip-permissions-unsafe is dangerous and only for isolated environments.'
    );
    return;
  }
  if (AUTH_FAILED_RE.test(combined)) {
    console.error(combined);
    console.error(
      '\nHint: set FACTORY_API_KEY, or run interactive `droid` → /login. ' +
        'On WSL, prefer FACTORY_API_KEY or DROID_CMD pointing at the Windows-authenticated binary.'
    );
    return;
  }
  console.error(combined);
  if (/not found|command not found/i.test(combined)) {
    console.error(
      '\nHint: Is Droid CLI installed? Run: node .claude/skills/omega-droid-cli/scripts/verify-setup.mjs'
    );
  }
}

async function run(promptText, opts) {
  try {
    assertNonEmptyPrompt(promptText);
  } catch {
    console.error(USAGE);
    process.exit(1);
  }

  const cliArgs = buildDroidArgs({
    prompt: promptText,
    model: opts.model,
    reasoningEffort: opts.reasoningEffort,
    auto: opts.auto,
    outputJson: opts.outputJson,
    useSpec: opts.useSpec,
    skipPermissionsUnsafe: opts.skipPermissionsUnsafe,
  });
  const runOptions = {
    stdio: ['ignore', 'pipe', 'pipe'],
    shell: false,
  };
  const candidates = getExecutables(cliArgs, process.platform === 'win32');
  const result = await runWithFallback(candidates, runOptions, opts.timeoutMs);

  if (result.code !== 0) {
    printFailure(result.stderr, result.stdout, result.timedOut);
    process.exit(result.timedOut ? 124 : (result.code ?? 1));
  }

  process.stdout.write(result.stdout);
}

export function isEntryPoint() {
  if (!process.argv[1]) return false;
  return path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
}

async function main() {
  let opts;
  try {
    opts = parseCliArgs(process.argv.slice(2));
  } catch (err) {
    console.error(err && err.message ? err.message : String(err));
    console.error(USAGE);
    process.exit(1);
  }

  if (opts.help) {
    console.log(USAGE);
    process.exit(0);
  }

  if (opts.prompt) {
    await run(opts.prompt, opts);
    return;
  }

  const rl = createInterface({ input: process.stdin });
  const lines = [];
  let stdinBytes = 0;
  let stdinLimitExceeded = false;
  const newlineBytes = 1;
  rl.on('line', (line) => {
    if (stdinLimitExceeded) return;
    const separatorBytes = lines.length > 0 ? newlineBytes : 0;
    const nextBytes = stdinBytes + separatorBytes + Buffer.byteLength(line, 'utf8');
    if (nextBytes > EFFECTIVE_MAX_STDIN_BYTES) {
      stdinLimitExceeded = true;
      rl.close();
      return;
    }
    stdinBytes = nextBytes;
    lines.push(line);
  });
  rl.on('close', async () => {
    if (stdinLimitExceeded) {
      console.error(
        `Input from stdin exceeds ${(EFFECTIVE_MAX_STDIN_BYTES / (1024 * 1024)).toFixed(1)} MB limit. Provide a shorter prompt.`
      );
      process.exitCode = 1;
      return;
    }
    await run(lines.join('\n'), opts);
  });
}

if (isEntryPoint()) {
  await main();
}
