import { readFileSync } from 'node:fs';

const pkg = JSON.parse(
  readFileSync(new URL('../package.json', import.meta.url), 'utf8')
);

export const APP_NAME = 'AII';
export const APP_VERSION = pkg.version;
export const APP_DESCRIPTION = pkg.description;

export const API_BASE_URL = 'https://text.pollinations.ai';
export const DEFAULT_MODEL = 'openai';
export const DEFAULT_TIMEOUT_MS = 45000;
export const MAX_ENCODED_URL_LENGTH = 6000;
export const MAX_HISTORY_TURNS = 10;

export const KNOWN_MODELS = [
  'openai',
  'openai-fast',
  'gpt-oss',
  'gpt-oss-20b',
  'ovh-reasoning'
];

export const MODE_INSTRUCTIONS = {
  general: '',
  study:
    'You are a helpful study assistant for students. Give clear, accurate educational explanations suitable for learning and exams.',
  code:
    'You are a helpful programming assistant. Provide clean, well-structured code, clear explanations, and sample input/output when helpful.'
};

export const LENGTH_INSTRUCTIONS = {
  short: 'Keep the answer concise and to the point.',
  normal: '',
  detail: 'Provide a thorough, step-by-step detailed explanation with examples.'
};

/**
 * Parse command-line arguments into options and an optional single-shot prompt.
 * @param {string[]} argv
 */
export function parseArgs(argv) {
  const options = {
    help: false,
    version: false,
    mode: 'general',
    length: 'normal',
    model: DEFAULT_MODEL,
    plain: false,
    prompt: '',
    error: null
  };

  const positional = [];

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];

    if (arg === '--') {
      positional.push(...argv.slice(i + 1));
      break;
    }

    if (arg === '-h' || arg === '--help') {
      options.help = true;
    } else if (arg === '-v' || arg === '--version') {
      options.version = true;
    } else if (arg === '--study') {
      options.mode = 'study';
    } else if (arg === '--code') {
      options.mode = 'code';
    } else if (arg === '--general') {
      options.mode = 'general';
    } else if (arg === '--short') {
      options.length = 'short';
    } else if (arg === '--normal') {
      options.length = 'normal';
    } else if (arg === '--detail') {
      options.length = 'detail';
    } else if (arg === '--plain' || arg === '--no-color') {
      options.plain = true;
    } else if (arg === '--model') {
      const next = argv[i + 1];
      if (!next || next.startsWith('-')) {
        options.error = 'Missing value for --model.';
        return options;
      }
      options.model = next;
      i += 1;
    } else if (arg.startsWith('--model=')) {
      const value = arg.slice('--model='.length).trim();
      if (!value) {
        options.error = 'Missing value for --model.';
        return options;
      }
      options.model = value;
    } else if (arg.startsWith('-')) {
      options.error = `Unknown option: ${arg}. Use --help to see available options.`;
      return options;
    } else {
      positional.push(arg);
    }
  }

  options.prompt = positional.join(' ').trim();
  return options;
}

/**
 * Format CLI help text.
 */
export function getCliHelpText() {
  return `${APP_NAME} v${APP_VERSION} - ${APP_DESCRIPTION}

Usage:
  aii [options] [prompt]
  npx ask-aii [options] [prompt]

Options:
  --study            Enable study mode (definitions, exam-ready answers, concepts)
  --code             Enable programming mode (code, debugging, algorithms)
  --general          Use general assistant mode (default)
  --short            Request concise answers
  --normal           Request balanced answers (default)
  --detail           Request detailed step-by-step explanations
  --model <alias>    Select model alias (default: ${DEFAULT_MODEL})
  --plain            Plain-text output without banners, colors, or spinners
  --no-color         Disable colored output
  -h, --help         Show this help message
  -v, --version      Show version number

Examples:
  aii
  aii "Explain machine learning"
  aii --code "Write a Python calculator"
  aii --study "Explain DBMS normalization"
  aii --short "What is an operating system?"
  echo "Explain HTTP status codes" | aii --short

Note:
  Prompts are sent to an external anonymous AI provider (${API_BASE_URL}).
  Do not submit passwords, API keys, or sensitive personal data.`;
}
