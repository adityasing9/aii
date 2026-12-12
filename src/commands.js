import {
  API_BASE_URL,
  APP_DESCRIPTION,
  APP_NAME,
  APP_VERSION,
  KNOWN_MODELS
} from './config.js';
import { fetchAvailableModels } from './api.js';

/**
 * Handle interactive slash commands and exit keywords.
 * Returns { handled: boolean, exit?: boolean, clearScreen?: boolean, output?: string }.
 */
export async function handleCommand(rawInput, { state, history, fetchImpl } = {}) {
  const trimmed = rawInput.trim();
  const lower = trimmed.toLowerCase();

  if (lower === 'exit' || lower === 'quit' || lower === '/exit') {
    return {
      handled: true,
      exit: true,
      output: 'Goodbye!'
    };
  }

  if (!trimmed.startsWith('/')) {
    return { handled: false };
  }

  const [cmdRaw, ...rest] = trimmed.split(/\s+/);
  const cmd = cmdRaw.toLowerCase();
  const arg = rest.join(' ').trim();

  switch (cmd) {
    case '/help':
      return {
        handled: true,
        output: getInteractiveHelpText(state)
      };

    case '/clear':
      return {
        handled: true,
        clearScreen: true,
        output: ''
      };

    case '/new':
      history?.clear();
      return {
        handled: true,
        output: 'Started a new conversation. Session memory cleared.'
      };

    case '/history': {
      const entries = history ? history.getAll() : [];
      if (entries.length === 0) {
        return {
          handled: true,
          output: 'No conversation history yet in this session.'
        };
      }
      const formatted = entries
        .map((entry, idx) => {
          const speaker = entry.role === 'user' ? 'You' : APP_NAME;
          const preview =
            entry.content.length > 200
              ? `${entry.content.slice(0, 197)}...`
              : entry.content;
          return `${idx + 1}. ${speaker}: ${preview}`;
        })
        .join('\n');
      return {
        handled: true,
        output: `Session history (${entries.length} messages):\n${formatted}`
      };
    }

    case '/study':
      state.mode = 'study';
      return {
        handled: true,
        output: 'Study mode enabled (great for concepts, definitions, 2/5/10-mark answers, and revision).'
      };

    case '/code':
      state.mode = 'code';
      return {
        handled: true,
        output: 'Programming mode enabled (code generation, debugging, and algorithm explanations).'
      };

    case '/general':
      state.mode = 'general';
      return {
        handled: true,
        output: 'General assistant mode enabled.'
      };

    case '/short':
      state.length = 'short';
      return {
        handled: true,
        output: 'Concise answer length enabled.'
      };

    case '/normal':
      state.length = 'normal';
      return {
        handled: true,
        output: 'Normal answer length enabled.'
      };

    case '/detail':
      state.length = 'detail';
      return {
        handled: true,
        output: 'Detailed answer length enabled.'
      };

    case '/model': {
      const available = await fetchAvailableModels({ fetchImpl });
      if (!arg) {
        return {
          handled: true,
          output:
            `Current model alias: ${state.model}\n` +
            `Available aliases: ${available.join(', ')}\n` +
            `Switch with: /model <alias>`
        };
      }

      if (!available.includes(arg)) {
        return {
          handled: true,
          output:
            `Unknown or unsupported model alias "${arg}".\n` +
            `Available aliases: ${available.join(', ')}`
        };
      }

      state.model = arg;
      return {
        handled: true,
        output: `Model alias switched to: ${state.model}`
      };
    }

    case '/about':
      return {
        handled: true,
        output:
          `${APP_NAME} v${APP_VERSION} - ${APP_DESCRIPTION}\n` +
          `Provider: Pollinations anonymous text endpoint (${API_BASE_URL})\n` +
          `Note: ${APP_NAME} is an independent CLI tool and is not an official OpenAI, Google, or Pollinations product.\n` +
          `Privacy: Prompts are sent to an external AI provider. Do not submit sensitive or confidential information.\n` +
          `Availability: Free anonymous access is subject to provider availability and rate limits.`
      };

    case '/version':
      return {
        handled: true,
        output: `${APP_NAME} v${APP_VERSION}`
      };

    default:
      return {
        handled: true,
        output: `Unknown command: ${cmd}. Type /help to see available commands.`
      };
  }
}

function getInteractiveHelpText(state) {
  const modeLabel = state?.mode || 'general';
  const lengthLabel = state?.length || 'normal';
  const modelLabel = state?.model || KNOWN_MODELS[0];

  return `Available commands:
  /help       Show available commands
  /exit       Exit application (or type exit / quit)
  /clear      Clear terminal
  /new        Start a new conversation
  /history    Show current conversation history
  /study      Enable study mode
  /code       Enable programming mode
  /general    Enable general mode
  /short      Enable concise answers
  /normal     Enable normal answers
  /detail     Enable detailed answers
  /model      Show or select supported model aliases
  /about      Display application information
  /version    Display installed version

Current settings: mode=${modeLabel}, length=${lengthLabel}, model=${modelLabel}`;
}
