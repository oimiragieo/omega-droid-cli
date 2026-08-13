/**
 * Integration tests for ask-droid.mjs with a stub `droid` on PATH.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync, chmodSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const SCRIPT_PATH = path.resolve('.claude/skills/omega-droid-cli/scripts/ask-droid.mjs');

function makeDroidStubDir() {
  const dir = mkdtempSync(path.join(tmpdir(), 'droid-stub-'));
  const stubJsPath = path.join(dir, 'droid-stub.mjs');

  writeFileSync(
    stubJsPath,
    `#!/usr/bin/env node
const mode = process.env.DROID_STUB_MODE || 'echo';
const args = process.argv.slice(2);
if (mode === 'json') {
  process.stdout.write('{"text":"stub response"}\\n');
} else if (mode === 'error') {
  process.stderr.write('stub failure');
  process.exit(2);
} else if (mode === 'auth') {
  process.stderr.write('Authentication failed. Please log in using /login or set a valid FACTORY_API_KEY');
  process.exit(1);
} else if (mode === 'perm') {
  process.stderr.write('Exec ended early: insufficient permission to proceed. Re-run with --auto medium or --auto high');
  process.exit(1);
} else if (mode === 'sleep') {
  setTimeout(() => {
    process.stdout.write('done');
  }, Number.parseInt(process.env.DROID_STUB_SLEEP_MS || '1000', 10));
} else {
  process.stdout.write(JSON.stringify({ args }));
}
`
  );

  const shimNames = process.platform === 'win32' ? ['droid.cmd'] : ['droid'];
  for (const name of shimNames) {
    const shimPath = path.join(dir, name);
    if (process.platform === 'win32') {
      writeFileSync(shimPath, `@echo off\r\n"${process.execPath}" "${stubJsPath}" %*\r\n`);
    } else {
      writeFileSync(shimPath, `#!/usr/bin/env bash\n"${process.execPath}" "${stubJsPath}" "$@"\n`);
      chmodSync(shimPath, 0o755);
    }
  }
  return dir;
}

function runAskDroid(args, mode, extraEnv = {}) {
  const stubDir = makeDroidStubDir();
  const env = {
    ...process.env,
    DROID_STUB_MODE: mode,
    ASK_DROID_WINDOWS_BRIDGE: '0',
    ...extraEnv,
    PATH: `${stubDir}${path.delimiter}${process.env.PATH || ''}`,
  };

  const result = spawnSync(process.execPath, [SCRIPT_PATH, ...args], {
    cwd: path.resolve('.'),
    env,
    encoding: 'utf8',
    timeout: 30000,
  });

  rmSync(stubDir, { recursive: true, force: true });
  return result;
}

describe('ask-droid integration', () => {
  it('forwards prompt as droid exec', () => {
    const result = runAskDroid(['hello world'], 'echo');
    assert.equal(result.status, 0);
    const parsed = JSON.parse(result.stdout);
    assert.deepEqual(parsed.args, ['exec', '-o', 'text', 'hello world']);
  });

  it('forwards --json and --auto medium', () => {
    const result = runAskDroid(['--json', '--auto', 'medium', 'prompt text'], 'echo');
    assert.equal(result.status, 0);
    const parsed = JSON.parse(result.stdout);
    assert.deepEqual(parsed.args, ['exec', '-o', 'json', '--auto', 'medium', 'prompt text']);
  });

  it('propagates non-zero exit and stderr', () => {
    const result = runAskDroid(['x'], 'error');
    assert.equal(result.status, 2);
    assert.match(result.stderr, /stub failure/);
  });

  it('hints on insufficient permission', () => {
    const result = runAskDroid(['edit files'], 'perm');
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /--auto medium/);
  });

  it('hints on auth failure', () => {
    const result = runAskDroid(['x'], 'auth');
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /FACTORY_API_KEY/);
  });

  it('returns 124 on timeout', () => {
    const result = runAskDroid(['slow'], 'sleep', {
      DROID_STUB_SLEEP_MS: '5000',
    });
    // Invoke with timeout via CLI flag
    const stubDir = makeDroidStubDir();
    const env = {
      ...process.env,
      DROID_STUB_MODE: 'sleep',
      DROID_STUB_SLEEP_MS: '5000',
      ASK_DROID_WINDOWS_BRIDGE: '0',
      PATH: `${stubDir}${path.delimiter}${process.env.PATH || ''}`,
    };
    const timed = spawnSync(process.execPath, [SCRIPT_PATH, 'slow', '--timeout-ms', '400'], {
      cwd: path.resolve('.'),
      env,
      encoding: 'utf8',
      timeout: 30000,
    });
    rmSync(stubDir, { recursive: true, force: true });
    assert.equal(timed.status, 124);
    void result;
  });

  it('reads prompt from stdin', () => {
    const stubDir = makeDroidStubDir();
    const env = {
      ...process.env,
      DROID_STUB_MODE: 'echo',
      ASK_DROID_WINDOWS_BRIDGE: '0',
      PATH: `${stubDir}${path.delimiter}${process.env.PATH || ''}`,
    };
    const result = spawnSync(process.execPath, [SCRIPT_PATH], {
      cwd: path.resolve('.'),
      env,
      encoding: 'utf8',
      input: 'stdin prompt\n',
      timeout: 30000,
    });
    rmSync(stubDir, { recursive: true, force: true });
    assert.equal(result.status, 0);
    const parsed = JSON.parse(result.stdout);
    assert.deepEqual(parsed.args, ['exec', '-o', 'text', 'stdin prompt']);
  });
});
