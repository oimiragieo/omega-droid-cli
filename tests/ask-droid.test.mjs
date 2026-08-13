/**
 * Unit tests for ask-droid.mjs arg parsing and command construction.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  assertNonEmptyPrompt,
  parseCliArgs,
} from '../.claude/skills/omega-droid-cli/scripts/parse-args.mjs';
import {
  buildDroidArgs,
  getExecutables,
  escapePowerShellSingleQuoted,
  isWsl,
} from '../.claude/skills/omega-droid-cli/scripts/ask-droid.mjs';

describe('parseCliArgs', () => {
  it('parses prompt and options', () => {
    const opts = parseCliArgs(['review this', '--model', 'glm-5.2', '--json', '--auto', 'medium']);
    assert.strictEqual(opts.prompt, 'review this');
    assert.strictEqual(opts.model, 'glm-5.2');
    assert.strictEqual(opts.outputJson, true);
    assert.strictEqual(opts.auto, 'medium');
  });

  it('parses reasoning effort and use-spec', () => {
    const opts = parseCliArgs(['prompt', '-r', 'high', '--use-spec']);
    assert.strictEqual(opts.reasoningEffort, 'high');
    assert.strictEqual(opts.useSpec, true);
  });

  it('rejects --auto combined with --skip-permissions-unsafe', () => {
    assert.throws(
      () => parseCliArgs(['p', '--auto', 'low', '--skip-permissions-unsafe']),
      /Cannot combine --auto/
    );
  });

  it('rejects invalid --auto', () => {
    assert.throws(() => parseCliArgs(['--auto', 'yolo']), /Invalid value for --auto/);
  });

  it('supports prompt after -- sentinel', () => {
    const opts = parseCliArgs(['--model', 'auto', '--', '--not-a-flag', 'value']);
    assert.strictEqual(opts.model, 'auto');
    assert.strictEqual(opts.prompt, '--not-a-flag value');
  });

  it('throws on unknown option', () => {
    assert.throws(() => parseCliArgs(['--yolo']), /Unknown option/);
  });
});

describe('assertNonEmptyPrompt', () => {
  it('throws for empty prompt', () => {
    assert.throws(() => assertNonEmptyPrompt('  '), /Prompt is required/);
  });
});

describe('buildDroidArgs', () => {
  it('constructs read-only exec by default', () => {
    const args = buildDroidArgs({
      prompt: 'hi',
      model: '',
      reasoningEffort: '',
      auto: '',
      outputJson: false,
      useSpec: false,
      skipPermissionsUnsafe: false,
    });
    assert.deepStrictEqual(args, ['exec', '-o', 'text', 'hi']);
  });

  it('includes model, reasoning, auto, json', () => {
    const args = buildDroidArgs({
      prompt: 'analyze',
      model: 'kimi-k2.7-code',
      reasoningEffort: 'high',
      auto: 'medium',
      outputJson: true,
      useSpec: true,
      skipPermissionsUnsafe: false,
    });
    assert.deepStrictEqual(args, [
      'exec',
      '-o',
      'json',
      '--auto',
      'medium',
      '--use-spec',
      '-m',
      'kimi-k2.7-code',
      '-r',
      'high',
      'analyze',
    ]);
  });
});

describe('getExecutables', () => {
  it('uses cmd.exe on Windows', () => {
    const candidates = getExecutables(['exec', '-o', 'text', 'x'], true, {});
    assert.strictEqual(candidates[0].executable, 'cmd.exe');
    assert.deepStrictEqual(candidates[0].args.slice(0, 4), ['/d', '/s', '/c', 'droid']);
  });

  it('prefers DROID_CMD override', () => {
    const candidates = getExecutables(['exec', 'x'], false, {
      DROID_CMD: '/opt/droid',
      ASK_DROID_WINDOWS_BRIDGE: '0',
    });
    assert.strictEqual(candidates[0].executable, '/opt/droid');
  });

  it('omits npx unless ASK_DROID_ALLOW_NPX=1', () => {
    const off = getExecutables(['exec', 'x'], false, { ASK_DROID_WINDOWS_BRIDGE: '0' });
    assert.ok(!off.some((c) => c.npxFallback));
    const on = getExecutables(['exec', 'x'], false, {
      ASK_DROID_WINDOWS_BRIDGE: '0',
      ASK_DROID_ALLOW_NPX: '1',
    });
    assert.ok(on.some((c) => c.npxFallback));
  });

  it('adds powershell bridge on forced WSL', () => {
    const candidates = getExecutables(['exec', '-o', 'text', "it's"], false, {
      ASK_DROID_FORCE_WSL: '1',
    });
    assert.strictEqual(candidates[0].executable, 'powershell.exe');
    assert.match(candidates[0].args.join(' '), /droid/);
  });
});

describe('helpers', () => {
  it('escapes PowerShell single quotes', () => {
    assert.strictEqual(escapePowerShellSingleQuoted("a'b"), "a''b");
  });

  it('detects forced WSL', () => {
    assert.strictEqual(isWsl({ ASK_DROID_FORCE_WSL: '1' }), true);
  });
});
