import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { parseArgs } from '../src/config.js';
import { detectCapabilities, formatResponse, renderBanner } from '../src/ui.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BIN_PATH = path.resolve(__dirname, '../bin/aii.js');

test('parseArgs handles flags and positional prompts', () => {
  const codeOpts = parseArgs(['--code', '--short', 'Write a Python calculator']);
  assert.equal(codeOpts.mode, 'code');
  assert.equal(codeOpts.length, 'short');
  assert.equal(codeOpts.prompt, 'Write a Python calculator');
  assert.equal(codeOpts.error, null);

  const studyOpts = parseArgs(['--study', '--detail', '--model', 'openai-fast', 'Explain', 'DBMS']);
  assert.equal(studyOpts.mode, 'study');
  assert.equal(studyOpts.length, 'detail');
  assert.equal(studyOpts.model, 'openai-fast');
  assert.equal(studyOpts.prompt, 'Explain DBMS');

  const badOpts = parseArgs(['--bad-flag']);
  assert.ok(badOpts.error);
});

test('CLI --help exits 0 and prints usage', () => {
  const res = spawnSync(process.execPath, [BIN_PATH, '--help'], { encoding: 'utf8' });
  assert.equal(res.status, 0);
  assert.ok(res.stdout.includes('Usage:'));
  assert.ok(res.stdout.includes('--study'));
  assert.ok(res.stdout.includes('--code'));
});

test('CLI --version exits 0 and prints version', () => {
  const res = spawnSync(process.execPath, [BIN_PATH, '--version'], { encoding: 'utf8' });
  assert.equal(res.status, 0);
  assert.match(res.stdout.trim(), /^AII v\d+\.\d+\.\d+$/);
});

test('CLI unknown flag exits 1 with error on stderr', () => {
  const res = spawnSync(process.execPath, [BIN_PATH, '--nonexistent'], { encoding: 'utf8' });
  assert.equal(res.status, 1);
  assert.ok(res.stderr.includes('Unknown option'));
});

test('CLI with empty piped stdin exits 1 gracefully', () => {
  const res = spawnSync(process.execPath, [BIN_PATH], {
    input: '   \n',
    encoding: 'utf8'
  });
  assert.equal(res.status, 1);
  assert.ok(res.stderr.includes('No prompt provided'));
});

test('UI renders minimal plain header and wraps markdown/code responses', () => {
  const plainCaps = detectCapabilities({ plain: true, stdout: { isTTY: true, columns: 60 }, env: {} });
  assert.equal(plainCaps.useColor, false);
  assert.equal(plainCaps.useUnicode, false);

  const banner = renderBanner(plainCaps);
  assert.ok(banner.includes('AII'));
  assert.ok(banner.includes('/help'));
  assert.ok(!banner.includes('╔'));
  assert.ok(!banner.includes('Study'));

  const formatted = formatResponse(
    'Here is a quick example:\n\n```python\nprint("hello")\n```\n\nIt prints hello.',
    plainCaps,
    { interactive: true }
  );
  assert.ok(formatted.includes('AII > Here is a quick example:'));
  assert.ok(formatted.includes('--- python ---'));
  assert.ok(formatted.includes('print("hello")'));
});
