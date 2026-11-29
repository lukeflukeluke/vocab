import { MAX_READING_CHARS } from '../events/types';

/**
 * The text cut to fit one event: at most MAX_READING_CHARS, and short enough once
 * written as JSON (quotes and line breaks take two characters) to stay well under the
 * sync server's 20,000-character limit per event. `cut` says whether anything was lost.
 */
export function fitReading(text: string): { text: string; cut: boolean } {
  let out = text.trim().slice(0, MAX_READING_CHARS);
  while (JSON.stringify(out).length > 16_000) out = out.slice(0, Math.floor(out.length * 0.9));
  // End at a sentence or a space, not in the middle of a word.
  if (out.length < text.trim().length) {
    const stop = Math.max(out.lastIndexOf('. '), out.lastIndexOf('\n'));
    out = stop > out.length * 0.8 ? out.slice(0, stop + 1) : out.slice(0, out.lastIndexOf(' '));
  }
  return { text: out.trim(), cut: out.trim().length < text.trim().length };
}
