/**
 * Pure argument parser for ask-droid.mjs.
 * Strict flag handling: throws on unknown options, missing values, and invalid types.
 * Exported for unit testing without spawning a process.
 */
export function assertNonEmptyPrompt(prompt) {
  if (!prompt || !prompt.trim()) {
    throw new Error('Prompt is required');
  }
}

/**
 * Parse CLI argv into structured options.
 * The `--` sentinel passes everything after it verbatim as the prompt.
 *
 * @param {string[]} argv - process.argv.slice(2)
 */
export function parseCliArgs(argv) {
  const opts = {
    model: '',
    reasoningEffort: '',
    auto: '',
    outputJson: false,
    useSpec: false,
    skipPermissionsUnsafe: false,
    timeoutMs: 0,
    help: false,
    prompt: '',
  };

  const promptParts = [];
  let readPromptVerbatim = false;

  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];

    if (readPromptVerbatim) {
      promptParts.push(token);
      continue;
    }

    if (token === '--') {
      readPromptVerbatim = true;
      continue;
    }
    if (token === '--help' || token === '-h') {
      opts.help = true;
      continue;
    }
    if (token === '--json') {
      opts.outputJson = true;
      continue;
    }
    if (token === '--use-spec') {
      opts.useSpec = true;
      continue;
    }
    if (token === '--skip-permissions-unsafe') {
      opts.skipPermissionsUnsafe = true;
      continue;
    }
    if (token === '--auto') {
      const value = argv[i + 1];
      if (!value || value.startsWith('-')) {
        throw new Error('Missing value for --auto; expected low, medium, or high');
      }
      const auto = value.trim().toLowerCase();
      if (auto !== 'low' && auto !== 'medium' && auto !== 'high') {
        throw new Error('Invalid value for --auto; expected low, medium, or high');
      }
      opts.auto = auto;
      i++;
      continue;
    }
    if (token === '--model' || token === '-m') {
      const value = argv[i + 1];
      if (!value || value.startsWith('-')) {
        throw new Error('Missing value for --model');
      }
      opts.model = value.trim();
      i++;
      continue;
    }
    if (token === '--reasoning-effort' || token === '-r') {
      const value = argv[i + 1];
      if (!value || value.startsWith('-')) {
        throw new Error('Missing value for --reasoning-effort');
      }
      opts.reasoningEffort = value.trim();
      i++;
      continue;
    }
    if (token === '--timeout-ms') {
      const value = argv[i + 1];
      const parsed = Number.parseInt(value || '', 10);
      if (!Number.isInteger(parsed) || parsed <= 0) {
        throw new Error('Invalid value for --timeout-ms; expected a positive integer');
      }
      opts.timeoutMs = parsed;
      i++;
      continue;
    }
    if (token.startsWith('-')) {
      throw new Error(`Unknown option: ${token}`);
    }
    promptParts.push(token);
  }

  if (opts.auto && opts.skipPermissionsUnsafe) {
    throw new Error('Cannot combine --auto with --skip-permissions-unsafe');
  }

  opts.prompt = promptParts.join(' ').trim();
  return opts;
}
