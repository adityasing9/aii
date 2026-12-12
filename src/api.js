import {
  API_BASE_URL,
  DEFAULT_MODEL,
  DEFAULT_TIMEOUT_MS,
  KNOWN_MODELS,
  MAX_ENCODED_URL_LENGTH
} from './config.js';

export class ApiError extends Error {
  /**
   * @param {string} message
   * @param {object} [details]
   * @param {number} [details.status]
   * @param {string} [details.code]
   * @param {string|null} [details.retryAfter]
   */
  constructor(message, { status = 0, code = 'API_ERROR', retryAfter = null } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.retryAfter = retryAfter;
  }
}

/**
 * Build the Pollinations GET request URL using encodeURIComponent.
 * @param {string} prompt
 * @param {string} [model]
 */
export function buildRequestUrl(prompt, model = DEFAULT_MODEL) {
  const encodedPrompt = encodeURIComponent(prompt);
  const encodedModel = encodeURIComponent(model || DEFAULT_MODEL);
  return `${API_BASE_URL}/${encodedPrompt}?model=${encodedModel}`;
}

/**
 * Send a text generation request to the Pollinations anonymous text endpoint.
 * Does not aggressively retry failed requests.
 */
export async function generateText({
  prompt,
  model = DEFAULT_MODEL,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  signal,
  fetchImpl = globalThis.fetch
}) {
  if (typeof fetchImpl !== 'function') {
    throw new ApiError(
      'Native fetch is unavailable. Please upgrade to Node.js 22 or newer.',
      { code: 'UNSUPPORTED_RUNTIME' }
    );
  }

  const trimmed = typeof prompt === 'string' ? prompt.trim() : '';
  if (!trimmed) {
    throw new ApiError('Please enter a non-empty prompt.', {
      code: 'EMPTY_PROMPT'
    });
  }

  const url = buildRequestUrl(trimmed, model);
  if (url.length > MAX_ENCODED_URL_LENGTH) {
    throw new ApiError(
      'Your prompt is too long for the URL request limit. Please shorten your prompt or start a /new conversation.',
      { code: 'PROMPT_TOO_LONG' }
    );
  }

  const controller = new AbortController();
  let timedOut = false;
  let abortedByCaller = false;

  const onCallerAbort = () => {
    abortedByCaller = true;
    controller.abort();
  };

  if (signal) {
    if (signal.aborted) {
      throw new ApiError('Request cancelled.', { code: 'ABORTED' });
    }
    signal.addEventListener('abort', onCallerAbort, { once: true });
  }

  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  let response;
  try {
    response = await fetchImpl(url, {
      method: 'GET',
      headers: {
        Accept: 'text/plain, text/markdown;q=0.9, */*;q=0.8'
      },
      signal: controller.signal
    });
  } catch (err) {
    if (abortedByCaller) {
      throw new ApiError('Request cancelled.', { code: 'ABORTED' });
    }
    if (timedOut || err?.name === 'AbortError') {
      const seconds = Math.round(timeoutMs / 1000);
      throw new ApiError(
        `Request timed out after ${seconds}s. Please check your internet connection or try a shorter prompt.`,
        { code: 'TIMEOUT' }
      );
    }
    throw new ApiError(
      'Network error: unable to reach the AI service. Please check your internet connection and try again.',
      { code: 'NETWORK_ERROR' }
    );
  } finally {
    clearTimeout(timer);
    if (signal) {
      signal.removeEventListener('abort', onCallerAbort);
    }
  }

  if (!response.ok) {
    throw await buildHttpError(response);
  }

  const text = (await response.text()).trim();
  if (!text) {
    throw new ApiError(
      'The AI provider returned an empty response. Please try rephrasing your question.',
      { status: response.status, code: 'EMPTY_RESPONSE' }
    );
  }

  return {
    text,
    model: model || DEFAULT_MODEL,
    modelUsed: response.headers?.get?.('x-model-used') || null
  };
}

async function buildHttpError(response) {
  const status = response.status;
  const retryAfter = response.headers?.get?.('retry-after') || null;
  let bodySnippet = '';

  try {
    const raw = await response.text();
    bodySnippet = raw.replace(/\s+/g, ' ').trim().slice(0, 160);
  } catch {
    // Ignore body read errors on error responses
  }

  if (status === 402) {
    return new ApiError(
      'Provider quota or payment limit reached (HTTP 402). Anonymous free access may be temporarily restricted by the provider.',
      { status, code: 'PAYMENT_REQUIRED' }
    );
  }

  if (status === 429) {
    const waitHint = retryAfter ? ` (retry after ${retryAfter}s)` : '';
    return new ApiError(
      `Rate limit reached (HTTP 429)${waitHint}. Please wait a moment before sending another request.`,
      { status, code: 'RATE_LIMITED', retryAfter }
    );
  }

  if (status === 500) {
    return new ApiError(
      'The AI provider encountered an internal server error (HTTP 500). Please try again shortly.',
      { status, code: 'SERVER_ERROR' }
    );
  }

  if (status === 503) {
    return new ApiError(
      'The AI service is temporarily unavailable (HTTP 503). Please try again shortly.',
      { status, code: 'SERVICE_UNAVAILABLE' }
    );
  }

  const detail = bodySnippet ? ` (${bodySnippet})` : '';
  return new ApiError(`Request failed with HTTP ${status}${detail}.`, {
    status,
    code: 'HTTP_ERROR'
  });
}

/**
 * Fetch available model aliases from Pollinations, with safe fallback to known aliases.
 */
export async function fetchAvailableModels({
  timeoutMs = 5000,
  fetchImpl = globalThis.fetch
} = {}) {
  if (typeof fetchImpl !== 'function') {
    return [...KNOWN_MODELS];
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetchImpl(`${API_BASE_URL}/models`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal
    });

    if (!res.ok) {
      return [...KNOWN_MODELS];
    }

    const data = await res.json();
    if (!Array.isArray(data)) {
      return [...KNOWN_MODELS];
    }

    const aliases = new Set();
    for (const item of data) {
      if (item && typeof item.name === 'string' && item.name.trim()) {
        aliases.add(item.name.trim());
      }
      if (Array.isArray(item?.aliases)) {
        for (const alias of item.aliases) {
          if (typeof alias === 'string' && alias.trim()) {
            aliases.add(alias.trim());
          }
        }
      }
    }

    return aliases.size > 0 ? Array.from(aliases) : [...KNOWN_MODELS];
  } catch {
    return [...KNOWN_MODELS];
  } finally {
    clearTimeout(timer);
  }
}
