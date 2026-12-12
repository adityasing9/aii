import {
  API_BASE_URL,
  DEFAULT_MODEL,
  LENGTH_INSTRUCTIONS,
  MAX_ENCODED_URL_LENGTH,
  MODE_INSTRUCTIONS
} from './config.js';
import { generateText } from './api.js';

/**
 * Build a bounded prompt combining active mode/length guidance,
 * recent in-session history, and the current user question.
 */
export function buildPrompt({
  userPrompt,
  mode = 'general',
  length = 'normal',
  history = null,
  model = DEFAULT_MODEL
}) {
  const cleanUserPrompt = userPrompt.trim();
  const instructions = [MODE_INSTRUCTIONS[mode], LENGTH_INSTRUCTIONS[length]]
    .filter(Boolean)
    .join(' ');

  const baseUrlOverhead =
    `${API_BASE_URL}/?model=${encodeURIComponent(model)}`.length + 64;
  const maxEncodedPromptChars = MAX_ENCODED_URL_LENGTH - baseUrlOverhead;

  const currentSection = instructions
    ? `Instructions: ${instructions}\n\nUser: ${cleanUserPrompt}`
    : cleanUserPrompt;

  const currentEncodedLength = encodeURIComponent(currentSection).length;
  if (!history || history.isEmpty()) {
    return currentSection;
  }

  const header = 'Conversation so far:\n';
  const footer = instructions
    ? `\n\nInstructions: ${instructions}\n\nCurrent question:\n${cleanUserPrompt}`
    : `\n\nCurrent question:\n${cleanUserPrompt}`;

  const fixedCost =
    encodeURIComponent(header).length + encodeURIComponent(footer).length;
  const historyBudget = maxEncodedPromptChars - fixedCost;

  if (historyBudget <= 80) {
    return currentSection;
  }

  const bounded = history.getBoundedContext(historyBudget);
  if (bounded.length === 0) {
    return currentSection;
  }

  const formattedHistory = bounded
    .map((entry) => {
      const label = entry.role === 'user' ? 'User' : 'Assistant';
      return `${label}: ${entry.content}`;
    })
    .join('\n');

  const combined = `${header}${formattedHistory}${footer}`;
  if (encodeURIComponent(combined).length > maxEncodedPromptChars) {
    return currentEncodedLength <= maxEncodedPromptChars
      ? currentSection
      : cleanUserPrompt;
  }

  return combined;
}

/**
 * Send a user question to the AI service and update in-session history on success.
 */
export async function askAssistant({
  userPrompt,
  state,
  history,
  signal,
  fetchImpl
}) {
  const prompt = buildPrompt({
    userPrompt,
    mode: state.mode,
    length: state.length,
    history,
    model: state.model
  });

  const result = await generateText({
    prompt,
    model: state.model,
    signal,
    fetchImpl
  });

  if (history) {
    history.add('user', userPrompt.trim());
    history.add('assistant', result.text);
  }

  return result;
}
