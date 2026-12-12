#!/usr/bin/env node

import readline from 'node:readline';
import {
  APP_NAME,
  APP_VERSION,
  getCliHelpText,
  parseArgs
} from '../src/config.js';
import { askAssistant } from '../src/chat.js';
import { handleCommand } from '../src/commands.js';
import { ConversationHistory } from '../src/history.js';
import {
  createSpinner,
  detectCapabilities,
  formatError,
  formatResponse,
  formatSystemMessage,
  getPromptLabel,
  renderBanner
} from '../src/ui.js';

async function readPipedStdin(hasPositionalPrompt) {
  if (process.stdin.isTTY) {
    return '';
  }

  return new Promise((resolve) => {
    const chunks = [];
    let settled = false;
    let idleTimer = null;

    const finish = (value) => {
      if (settled) return;
      settled = true;
      if (idleTimer) clearTimeout(idleTimer);
      process.stdin.removeAllListeners('data');
      process.stdin.removeAllListeners('end');
      process.stdin.removeAllListeners('error');
      process.stdin.pause();
      resolve(value);
    };

    if (hasPositionalPrompt) {
      // In non-TTY runners (e.g. Jupyter/CI/subprocesses) stdin may stay open with no data.
      idleTimer = setTimeout(() => finish(''), 50);
    }

    process.stdin.setEncoding('utf8');
    process.stdin.on('data', (chunk) => {
      if (idleTimer) {
        clearTimeout(idleTimer);
        idleTimer = null;
      }
      chunks.push(chunk);
    });
    process.stdin.on('end', () => finish(chunks.join('').trim()));
    process.stdin.on('error', () => finish(''));
  });
}

async function runSingleShot(prompt, state, caps) {
  try {
    const result = await askAssistant({
      userPrompt: prompt,
      state,
      history: null
    });
    process.stdout.write(`${formatResponse(result.text, caps, { interactive: false })}\n`);
    return 0;
  } catch (err) {
    process.stderr.write(`${formatError(err.message, caps, { interactive: false })}\n`);
    return 1;
  }
}

async function runInteractive(state, caps) {
  const history = new ConversationHistory();
  let activeController = null;
  let isClosing = false;

  process.stdout.write(`${renderBanner(caps)}\n`);

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
    terminal: true
  });

  const showPrompt = () => {
    if (!isClosing) {
      rl.setPrompt(getPromptLabel(caps));
      rl.prompt();
    }
  };

  rl.on('SIGINT', () => {
    if (activeController) {
      activeController.abort();
      return;
    }
    isClosing = true;
    process.stdout.write(`${formatSystemMessage('Goodbye!', caps)}`);
    rl.close();
  });

  rl.on('close', () => {
    if (!isClosing) {
      isClosing = true;
      process.stdout.write(`${formatSystemMessage('Goodbye!', caps)}`);
    }
    process.exit(0);
  });

  showPrompt();

  for await (const rawLine of rl) {
    if (isClosing) {
      break;
    }

    const input = rawLine.trim();
    if (!input) {
      showPrompt();
      continue;
    }

    const cmdResult = await handleCommand(input, { state, history });
    if (cmdResult.handled) {
      if (cmdResult.clearScreen) {
        process.stdout.write('\x1b[2J\x1b[H');
      }
      if (cmdResult.output) {
        process.stdout.write(formatSystemMessage(cmdResult.output, caps));
      }
      if (cmdResult.exit) {
        isClosing = true;
        rl.close();
        break;
      }
      showPrompt();
      continue;
    }

    activeController = new AbortController();
    const spinner = createSpinner(`Thinking (${state.model})...`, caps);

    try {
      const result = await askAssistant({
        userPrompt: input,
        state,
        history,
        signal: activeController.signal
      });
      spinner.stop();
      process.stdout.write(formatResponse(result.text, caps, { interactive: true }));
    } catch (err) {
      spinner.stop();
      if (err.code === 'ABORTED') {
        process.stdout.write(formatSystemMessage('Request cancelled.', caps));
      } else {
        process.stdout.write(formatError(err.message, caps, { interactive: true }));
      }
    } finally {
      activeController = null;
    }

    showPrompt();
  }
}

async function main() {
  const options = parseArgs(process.argv.slice(2));

  if (options.error) {
    process.stderr.write(`Error: ${options.error}\n`);
    process.exit(1);
  }

  if (options.help) {
    process.stdout.write(`${getCliHelpText()}\n`);
    process.exit(0);
  }

  if (options.version) {
    process.stdout.write(`${APP_NAME} v${APP_VERSION}\n`);
    process.exit(0);
  }

  const state = {
    mode: options.mode,
    length: options.length,
    model: options.model
  };

  const pipedInput = await readPipedStdin(Boolean(options.prompt));
  const singleShotPrompt = [options.prompt, pipedInput].filter(Boolean).join('\n\n').trim();

  if (singleShotPrompt) {
    const plainCaps = detectCapabilities({ plain: true });
    const exitCode = await runSingleShot(singleShotPrompt, state, plainCaps);
    process.exit(exitCode);
  }

  if (!process.stdin.isTTY) {
    process.stderr.write('Error: No prompt provided via arguments or standard input.\n');
    process.exit(1);
  }

  const caps = detectCapabilities({ plain: options.plain });
  await runInteractive(state, caps);
}

main().catch((err) => {
  process.stderr.write(`Fatal error: ${err?.message || err}\n`);
  process.exit(1);
});
