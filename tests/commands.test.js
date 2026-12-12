import test from 'node:test';
import assert from 'node:assert/strict';
import { handleCommand } from '../src/commands.js';
import { ConversationHistory } from '../src/history.js';
import { askAssistant, buildPrompt } from '../src/chat.js';
import { MAX_ENCODED_URL_LENGTH } from '../src/config.js';

function createContext() {
  return {
    state: { mode: 'general', length: 'normal', model: 'openai' },
    history: new ConversationHistory(),
    fetchImpl: async () =>
      new Response(
        JSON.stringify([{ name: 'openai-fast', aliases: ['openai', 'gpt-oss'] }]),
        { status: 200 }
      )
  };
}

test('slash commands switch modes and answer lengths', async () => {
  const ctx = createContext();

  let res = await handleCommand('/study', ctx);
  assert.equal(res.handled, true);
  assert.equal(ctx.state.mode, 'study');

  res = await handleCommand('/code', ctx);
  assert.equal(ctx.state.mode, 'code');

  res = await handleCommand('/general', ctx);
  assert.equal(ctx.state.mode, 'general');

  res = await handleCommand('/short', ctx);
  assert.equal(ctx.state.length, 'short');

  res = await handleCommand('/detail', ctx);
  assert.equal(ctx.state.length, 'detail');

  res = await handleCommand('/normal', ctx);
  assert.equal(ctx.state.length, 'normal');
});

test('exit, quit, and /exit trigger clean exit', async () => {
  const ctx = createContext();
  for (const cmd of ['/exit', 'exit', 'quit']) {
    const res = await handleCommand(cmd, ctx);
    assert.equal(res.handled, true);
    assert.equal(res.exit, true);
  }
});

test('/help, /clear, /about, /version, and unknown commands work', async () => {
  const ctx = createContext();

  const help = await handleCommand('/help', ctx);
  assert.ok(help.output.includes('/study'));
  assert.ok(help.output.includes('/code'));

  const clear = await handleCommand('/clear', ctx);
  assert.equal(clear.clearScreen, true);

  const about = await handleCommand('/about', ctx);
  assert.ok(about.output.includes('Pollinations'));
  assert.ok(about.output.includes('not an official'));

  const version = await handleCommand('/version', ctx);
  assert.ok(version.output.includes('AII v'));

  const unknown = await handleCommand('/doesnotexist', ctx);
  assert.equal(unknown.handled, true);
  assert.ok(unknown.output.includes('/help'));
});

test('/model lists and switches supported aliases', async () => {
  const ctx = createContext();

  const listRes = await handleCommand('/model', ctx);
  assert.ok(listRes.output.includes('openai'));
  assert.ok(listRes.output.includes('openai-fast'));

  const switchRes = await handleCommand('/model openai-fast', ctx);
  assert.equal(ctx.state.model, 'openai-fast');
  assert.ok(switchRes.output.includes('openai-fast'));

  const badRes = await handleCommand('/model invalid-model', ctx);
  assert.equal(ctx.state.model, 'openai-fast');
  assert.ok(badRes.output.includes('Unknown or unsupported'));
});

test('conversation history records turns, formats /history, and clears on /new', async () => {
  const ctx = createContext();

  const mockFetch = async () => new Response('Naive Bayes is a probabilistic classifier.', { status: 200 });
  await askAssistant({
    userPrompt: 'Explain Naive Bayes',
    state: ctx.state,
    history: ctx.history,
    fetchImpl: mockFetch
  });

  const histRes = await handleCommand('/history', ctx);
  assert.ok(histRes.output.includes('Explain Naive Bayes'));
  assert.ok(histRes.output.includes('Naive Bayes is a probabilistic classifier.'));

  const followUpPrompt = buildPrompt({
    userPrompt: 'Give an example',
    mode: ctx.state.mode,
    length: ctx.state.length,
    history: ctx.history,
    model: ctx.state.model
  });
  assert.ok(followUpPrompt.includes('Conversation so far:'));
  assert.ok(followUpPrompt.includes('Explain Naive Bayes'));

  const newRes = await handleCommand('/new', ctx);
  assert.ok(newRes.output.includes('cleared'));
  assert.equal(ctx.history.isEmpty(), true);
});

test('buildPrompt bounds long history to stay within URL limits', () => {
  const history = new ConversationHistory();
  for (let i = 0; i < 8; i += 1) {
    history.add('user', `Question ${i}: ${'word '.repeat(120)}`);
    history.add('assistant', `Answer ${i}: ${'explanation '.repeat(120)}`);
  }

  const prompt = buildPrompt({
    userPrompt: 'Summarize the key point',
    mode: 'study',
    length: 'short',
    history,
    model: 'openai'
  });

  assert.ok(encodeURIComponent(prompt).length < MAX_ENCODED_URL_LENGTH);
  assert.ok(prompt.includes('Summarize the key point'));
});
