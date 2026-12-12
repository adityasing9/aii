import { MAX_HISTORY_TURNS } from './config.js';

/**
 * In-memory conversation history for a single CLI session.
 * History is never written to disk.
 */
export class ConversationHistory {
  constructor(maxTurns = MAX_HISTORY_TURNS) {
    this.maxTurns = maxTurns;
    this.entries = [];
  }

  /**
   * Append a user or assistant message to session memory.
   * @param {'user'|'assistant'} role
   * @param {string} content
   */
  add(role, content) {
    if (!content || typeof content !== 'string') {
      return;
    }
    this.entries.push({
      role,
      content: content.trim(),
      timestamp: Date.now()
    });

    const maxEntries = this.maxTurns * 2;
    if (this.entries.length > maxEntries) {
      this.entries = this.entries.slice(this.entries.length - maxEntries);
    }
  }

  clear() {
    this.entries = [];
  }

  isEmpty() {
    return this.entries.length === 0;
  }

  getAll() {
    return this.entries.map((entry) => ({ ...entry }));
  }

  /**
   * Return recent messages formatted to fit within an encoded character budget.
   * @param {number} maxEncodedChars
   * @returns {Array<{role: 'user'|'assistant', content: string}>}
   */
  getBoundedContext(maxEncodedChars) {
    if (this.entries.length === 0 || maxEncodedChars <= 80) {
      return [];
    }

    const selected = [];
    let usedEncodedChars = 0;

    for (let i = this.entries.length - 1; i >= 0; i -= 1) {
      const entry = this.entries[i];
      const label = entry.role === 'user' ? 'User: ' : 'Assistant: ';
      let text = entry.content;
      const linePrefixCost = encodeURIComponent(`${label}\n`).length;
      const remaining = maxEncodedChars - usedEncodedChars - linePrefixCost;

      if (remaining <= 40) {
        break;
      }

      if (encodeURIComponent(text).length > remaining) {
        text = truncateToEncodedLimit(text, remaining);
        if (!text) {
          break;
        }
        selected.unshift({ role: entry.role, content: text });
        break;
      }

      usedEncodedChars += encodeURIComponent(`${label}${text}\n`).length;
      selected.unshift({ role: entry.role, content: text });
    }

    return selected;
  }
}

function truncateToEncodedLimit(text, maxEncodedChars) {
  if (maxEncodedChars <= 12) {
    return '';
  }
  const suffix = '...';
  const target = maxEncodedChars - encodeURIComponent(suffix).length;
  let end = Math.min(text.length, target);

  while (end > 0 && encodeURIComponent(text.slice(0, end)).length > target) {
    end = Math.floor(end * 0.85);
  }

  if (end <= 0) {
    return '';
  }

  return `${text.slice(0, end).trimEnd()}${suffix}`;
}
