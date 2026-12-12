import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ApiError,
  buildRequestUrl,
  fetchAvailableModels,
  generateText
} from '../src/api.js';
import { KNOWN_MODELS, MAX_ENCODED_URL_LENGTH } from '../src/config.js';

test('buildRequestUrl encodes spaces, special characters, and Unicode', () => {
  const prompt = 'Explain O(n log n) & π ≈ 3.14? #algo 🚀';
  const url = buildRequestUrl(prompt, 'openai');
  assert.ok(url.startsWith('https://text.pollinations.ai/'));
  assert.ok(url.endsWith('?model=openai'));
  assert.ok(url.includes(encodeURIComponent(prompt)));
});

test('generateText returns trimmed text on HTTP 200', async () => {
  let seenUrl = '';
  const mockFetch = async (url) => {
    seenUrl = url;
    return new Response('  Python is a high-level language.  \n', {
      status: 200,
      headers: { 'x-model-used': 'gpt-6-luna-classic' }
    });
  };

  const res = await generateText({
    prompt: 'Explain Python',
    model: 'openai',
    fetchImpl: mockFetch
  });

  assert.equal(seenUrl, 'https://text.pollinations.ai/Explain%20Python?model=openai');
  assert.equal(res.text, 'Python is a high-level language.');
  assert.equal(res.model, 'openai');
  assert.equal(res.modelUsed, 'gpt-6-luna-classic');
});

test('generateText rejects empty prompts', async () => {
  await assert.rejects(
    () => generateText({ prompt: '   ', fetchImpl: async () => new Response('ok') }),
    (err) => err instanceof ApiError && err.code === 'EMPTY_PROMPT'
  );
});

test('generateText rejects prompts exceeding URL length limit', async () => {
  const hugePrompt = 'a'.repeat(MAX_ENCODED_URL_LENGTH + 100);
  await assert.rejects(
    () => generateText({ prompt: hugePrompt, fetchImpl: async () => new Response('ok') }),
    (err) => err instanceof ApiError && err.code === 'PROMPT_TOO_LONG'
  );
});

test('generateText handles HTTP 402 without retrying', async () => {
  let calls = 0;
  const mockFetch = async () => {
    calls += 1;
    return new Response('Payment required', { status: 402 });
  };

  await assert.rejects(
    () => generateText({ prompt: 'Hello', fetchImpl: mockFetch }),
    (err) =>
      err instanceof ApiError &&
      err.status === 402 &&
      err.code === 'PAYMENT_REQUIRED' &&
      /402/.test(err.message)
  );
  assert.equal(calls, 1);
});

test('generateText handles HTTP 429 with Retry-After and does not retry', async () => {
  let calls = 0;
  const mockFetch = async () => {
    calls += 1;
    return new Response('Too many requests', {
      status: 429,
      headers: { 'retry-after': '12' }
    });
  };

  await assert.rejects(
    () => generateText({ prompt: 'Hello', fetchImpl: mockFetch }),
    (err) =>
      err instanceof ApiError &&
      err.status === 429 &&
      err.code === 'RATE_LIMITED' &&
      err.retryAfter === '12' &&
      /retry after 12s/i.test(err.message)
  );
  assert.equal(calls, 1);
});

test('generateText handles HTTP 500 and 503 gracefully', async () => {
  await assert.rejects(
    () =>
      generateText({
        prompt: 'Hello',
        fetchImpl: async () => new Response('Internal error', { status: 500 })
      }),
    (err) => err instanceof ApiError && err.status === 500 && err.code === 'SERVER_ERROR'
  );

  await assert.rejects(
    () =>
      generateText({
        prompt: 'Hello',
        fetchImpl: async () => new Response('Unavailable', { status: 503 })
      }),
    (err) =>
      err instanceof ApiError && err.status === 503 && err.code === 'SERVICE_UNAVAILABLE'
  );
});

test('generateText handles network failures gracefully', async () => {
  const mockFetch = async () => {
    throw new TypeError('fetch failed');
  };

  await assert.rejects(
    () => generateText({ prompt: 'Hello', fetchImpl: mockFetch }),
    (err) => err instanceof ApiError && err.code === 'NETWORK_ERROR'
  );
});

test('generateText handles request timeout', async () => {
  const mockFetch = (_url, { signal }) =>
    new Promise((_resolve, reject) => {
      signal.addEventListener('abort', () => {
        const err = new Error('Aborted');
        err.name = 'AbortError';
        reject(err);
      });
    });

  await assert.rejects(
    () => generateText({ prompt: 'Hello', timeoutMs: 25, fetchImpl: mockFetch }),
    (err) => err instanceof ApiError && err.code === 'TIMEOUT'
  );
});

test('generateText handles caller cancellation', async () => {
  const controller = new AbortController();
  const mockFetch = (_url, { signal }) =>
    new Promise((_resolve, reject) => {
      signal.addEventListener('abort', () => {
        const err = new Error('Aborted');
        err.name = 'AbortError';
        reject(err);
      });
    });

  setTimeout(() => controller.abort(), 15);

  await assert.rejects(
    () =>
      generateText({
        prompt: 'Hello',
        timeoutMs: 5000,
        signal: controller.signal,
        fetchImpl: mockFetch
      }),
    (err) => err instanceof ApiError && err.code === 'ABORTED'
  );
});

test('fetchAvailableModels parses aliases and falls back on failure', async () => {
  const models = await fetchAvailableModels({
    fetchImpl: async () =>
      new Response(
        JSON.stringify([{ name: 'openai-fast', aliases: ['openai', 'gpt-oss'] }]),
        { status: 200 }
      )
  });
  assert.deepEqual(models, ['openai-fast', 'openai', 'gpt-oss']);

  const fallback = await fetchAvailableModels({
    fetchImpl: async () => {
      throw new Error('offline');
    }
  });
  assert.deepEqual(fallback, KNOWN_MODELS);
});
