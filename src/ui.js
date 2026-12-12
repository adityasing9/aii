import { APP_NAME } from './config.js';

const ANSI = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  dim: '\x1b[2m',
  cyan: '\x1b[36m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  red: '\x1b[31m',
  magenta: '\x1b[35m',
  gray: '\x1b[90m'
};

/**
 * Detect terminal color and Unicode capabilities.
 */
export function detectCapabilities({
  plain = false,
  stdout = process.stdout,
  env = process.env
} = {}) {
  const isTTY = Boolean(stdout?.isTTY);
  const forceColor = env.FORCE_COLOR === '1' || env.FORCE_COLOR === 'true';
  const noColor =
    plain ||
    env.NO_COLOR !== undefined ||
    env.TERM === 'dumb' ||
    (!isTTY && !forceColor);

  const isWin = process.platform === 'win32';
  const modernWinTerm = Boolean(
    env.WT_SESSION ||
      env.TERM_PROGRAM === 'vscode' ||
      env.ConEmuANSI === 'ON' ||
      env.TERM?.includes('xterm')
  );

  const useUnicode =
    !plain &&
    env.TERM !== 'dumb' &&
    env.AII_ASCII !== '1' &&
    (!isWin || modernWinTerm || isTTY);

  const columns = stdout?.columns || 80;

  return {
    isTTY,
    useColor: !noColor,
    useUnicode,
    columns
  };
}

function paint(text, code, useColor) {
  if (!useColor) {
    return text;
  }
  return `${code}${text}${ANSI.reset}`;
}

/**
 * Render the startup banner.
 */
export function renderBanner(caps) {
  const { useColor, useUnicode } = caps;

  const box = useUnicode
    ? [
        '╔══════════════════════════════════════╗',
        '║                 AII                  ║',
        '║       Your AI Terminal Assistant     ║',
        '╚══════════════════════════════════════╝'
      ]
    : [
        '+--------------------------------------+',
        '|                 AII                  |',
        '|       Your AI Terminal Assistant     |',
        '+--------------------------------------+'
      ];

  const sep = useUnicode ? '•' : '*';
  const tagline = `  Study ${sep} Code ${sep} Learn ${sep} Explore`;

  const lines = [
    '',
    ...box.map((line) => paint(line, `${ANSI.bold}${ANSI.cyan}`, useColor)),
    '',
    paint(tagline, ANSI.dim, useColor),
    '',
    paint('  Type /help for available commands.', ANSI.gray, useColor),
    paint('  Type /exit to quit.', ANSI.gray, useColor),
    ''
  ];

  return lines.join('\n');
}

/**
 * Format the interactive prompt label.
 */
export function getPromptLabel(caps) {
  return paint('You > ', `${ANSI.bold}${ANSI.green}`, caps.useColor);
}

/**
 * Start a lightweight terminal spinner in interactive TTY mode.
 */
export function createSpinner(label, caps, stdout = process.stdout) {
  if (!caps.isTTY) {
    return {
      stop() {}
    };
  }

  const frames = caps.useUnicode
    ? ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏']
    : ['|', '/', '-', '\\'];

  let index = 0;
  let stopped = false;

  const render = () => {
    if (stopped) return;
    const frame = paint(frames[index % frames.length], ANSI.cyan, caps.useColor);
    const text = paint(label, ANSI.dim, caps.useColor);
    stdout.write(`\r${frame} ${text}`);
    index += 1;
  };

  render();
  const timer = setInterval(render, 90);
  if (typeof timer.unref === 'function') {
    timer.unref();
  }

  return {
    stop() {
      if (stopped) return;
      stopped = true;
      clearInterval(timer);
      stdout.write('\r\x1b[2K');
    }
  };
}

/**
 * Format an assistant response with word wrapping, markdown styling,
 * and readable fenced code blocks.
 */
export function formatResponse(text, caps, { interactive = true } = {}) {
  if (!interactive) {
    return text.trim();
  }

  const prefix = paint(`${APP_NAME} > `, `${ANSI.bold}${ANSI.cyan}`, caps.useColor);
  const indent = '      ';
  const maxWidth = Math.min(Math.max(caps.columns - indent.length - 2, 40), 96);

  const segments = splitMarkdownBlocks(text.trim());
  const outputLines = [];
  let isFirstLine = true;

  const pushLine = (lineContent) => {
    if (isFirstLine) {
      outputLines.push(`${prefix}${lineContent}`);
      isFirstLine = false;
    } else if (lineContent === '') {
      outputLines.push('');
    } else {
      outputLines.push(`${indent}${lineContent}`);
    }
  };

  for (const segment of segments) {
    if (segment.type === 'code') {
      const langLabel = segment.lang ? ` ${segment.lang} ` : ' code ';
      const barChar = caps.useUnicode ? '─' : '-';
      const header = paint(
        `${barChar.repeat(3)}${langLabel}${barChar.repeat(Math.max(4, 34 - langLabel.length))}`,
        ANSI.dim,
        caps.useColor
      );
      const footer = paint(barChar.repeat(37), ANSI.dim, caps.useColor);

      pushLine(header);
      for (const codeLine of segment.content.split(/\r?\n/)) {
        pushLine(paint(codeLine, ANSI.yellow, caps.useColor));
      }
      pushLine(footer);
      continue;
    }

    const rawLines = segment.content.split(/\r?\n/);
    for (const rawLine of rawLines) {
      const trimmed = rawLine.trim();
      if (!trimmed) {
        pushLine('');
        continue;
      }

      if (/^#{1,6}\s+/.test(trimmed)) {
        const headingText = trimmed.replace(/^#{1,6}\s+/, '');
        for (const wrapped of wrapText(headingText, maxWidth)) {
          pushLine(paint(wrapped, `${ANSI.bold}${ANSI.magenta}`, caps.useColor));
        }
        continue;
      }

      const bulletMatch = rawLine.match(/^(\s*)([-*]|\d+\.)\s+(.*)$/);
      if (bulletMatch) {
        const bulletLead = `${bulletMatch[1]}${bulletMatch[2]} `;
        const body = styleInlineMarkdown(bulletMatch[3], caps.useColor);
        const wrapped = wrapText(bulletMatch[3], Math.max(20, maxWidth - bulletLead.length));
        wrapped.forEach((line, idx) => {
          const styled = styleInlineMarkdown(line, caps.useColor);
          if (idx === 0) {
            pushLine(`${bulletLead}${styled}`);
          } else {
            pushLine(`${' '.repeat(bulletLead.length)}${styled}`);
          }
        });
        if (wrapped.length === 0) {
          pushLine(`${bulletLead}${body}`);
        }
        continue;
      }

      for (const wrapped of wrapText(trimmed, maxWidth)) {
        pushLine(styleInlineMarkdown(wrapped, caps.useColor));
      }
    }
  }

  return `\n${outputLines.join('\n')}\n`;
}

export function formatError(message, caps, { interactive = true } = {}) {
  if (!interactive) {
    return `Error: ${message}`;
  }
  const label = paint('Error > ', `${ANSI.bold}${ANSI.red}`, caps.useColor);
  return `\n${label}${message}\n`;
}

export function formatSystemMessage(message, caps) {
  return `\n${paint(message, ANSI.gray, caps.useColor)}\n`;
}

function splitMarkdownBlocks(text) {
  const lines = text.split(/\r?\n/);
  const blocks = [];
  let inCode = false;
  let lang = '';
  let buffer = [];

  for (const line of lines) {
    const fence = line.match(/^```([\w.+-]*)\s*$/);
    if (fence) {
      if (!inCode) {
        if (buffer.length > 0) {
          blocks.push({ type: 'text', content: buffer.join('\n') });
          buffer = [];
        }
        inCode = true;
        lang = fence[1] || '';
      } else {
        blocks.push({ type: 'code', lang, content: buffer.join('\n') });
        buffer = [];
        inCode = false;
        lang = '';
      }
      continue;
    }
    buffer.push(line);
  }

  if (buffer.length > 0) {
    blocks.push({
      type: inCode ? 'code' : 'text',
      lang,
      content: buffer.join('\n')
    });
  }

  return blocks;
}

function wrapText(text, maxWidth) {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length === 0) {
    return [''];
  }

  const lines = [];
  let current = '';

  for (const word of words) {
    if (!current) {
      current = word;
    } else if (current.length + 1 + word.length <= maxWidth) {
      current += ` ${word}`;
    } else {
      lines.push(current);
      current = word;
    }
  }

  if (current) {
    lines.push(current);
  }

  return lines;
}

function styleInlineMarkdown(line, useColor) {
  if (!useColor) {
    return line;
  }
  return line
    .replace(/`([^`]+)`/g, (_, code) => `${ANSI.yellow}${code}${ANSI.reset}`)
    .replace(/\*\*([^*]+)\*\*/g, (_, bold) => `${ANSI.bold}${bold}${ANSI.reset}`);
}
