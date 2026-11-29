import { formsOf, type Bank, type BankEntry } from '../content/bank';
import { frontierFit } from '../content/candidates';
import { lemmaCandidates } from '../content/capture';
import type { State } from '../state/state';

// The reading companion (PLAN 9): a text split into words, with the words you are
// learning and the bank's words you have not met yet marked. Pure, so it can be tested
// and recomputed whenever your words change. Offline, no AI.

/**
 * learning: a word you are learning (tap: "seen in the wild").
 * new: a bank word you have not met, at your level (tap: capture it with its sentence).
 */
export type Mark = 'learning' | 'new';

export interface Token {
  text: string;
  /** Offset in the text. */
  start: number;
  /** A word (letters), as opposed to spaces and punctuation. */
  word: boolean;
  entryId?: string;
  mark?: Mark;
}

const WORD = /[A-Za-z]+(?:['’-][A-Za-z]+)*/g;

/** Every form of every entry, lower case, to the entries that have it. */
export function formIndex(bank: Bank): Map<string, BankEntry[]> {
  const index = new Map<string, BankEntry[]>();
  for (const entry of bank.entries) {
    for (const form of formsOf(entry)) {
      if (form.includes(' ')) continue; // Phrases are not matched word by word.
      const list = index.get(form);
      if (list) list.push(entry);
      else index.set(form, [entry]);
    }
  }
  return index;
}

/** The entries a word in a text could be ("studies", "Studied" and "study" all find study). */
export function entriesFor(word: string, index: Map<string, BankEntry[]>): BankEntry[] {
  const lower = word.toLowerCase().replace(/’/g, "'");
  const exact = index.get(lower);
  if (exact) return exact;
  for (const candidate of lemmaCandidates(lower).slice(1)) {
    const found = index.get(candidate);
    if (found) return found;
  }
  return [];
}

/** How a word is marked for you, and which entry it is. */
export function markFor(
  entries: readonly BankEntry[],
  state: State,
): { entryId: string; mark: Mark } | null {
  // A sense you are learning wins over another sense of the same word.
  const learning = entries.find((e) => state.words[e.id]?.status === 'active');
  if (learning) return { entryId: learning.id, mark: 'learning' };
  // Any sense you already have (known, parked, ignored...) means the word is not new.
  if (entries.some((e) => state.words[e.id])) return null;
  const placement = state.placements.at(-1)?.result ?? null;
  const fresh = entries.find((e) => !e.id.startsWith('my:') && frontierFit(e.band, placement) > -1);
  return fresh ? { entryId: fresh.id, mark: 'new' } : null;
}

/** The text as tokens, with your words marked. */
export function markText(text: string, index: Map<string, BankEntry[]>, state: State): Token[] {
  const tokens: Token[] = [];
  let last = 0;
  for (const match of text.matchAll(WORD)) {
    const start = match.index;
    if (start > last) tokens.push({ text: text.slice(last, start), start: last, word: false });
    const marked = markFor(entriesFor(match[0], index), state);
    tokens.push({ text: match[0], start, word: true, ...marked });
    last = start + match[0].length;
  }
  if (last < text.length) tokens.push({ text: text.slice(last), start: last, word: false });
  return tokens;
}

/** Distinct marked words: how many you are learning and how many are new. */
export function countMarks(tokens: readonly Token[]): { learning: number; new: number } {
  const seen = { learning: new Set<string>(), new: new Set<string>() };
  for (const t of tokens) if (t.mark && t.entryId) seen[t.mark].add(t.entryId);
  return { learning: seen.learning.size, new: seen.new.size };
}

/** The sentence around an offset in the text, tidied, for capturing a word with it. */
export function sentenceAt(text: string, offset: number): string {
  const before = text.slice(0, offset);
  const after = text.slice(offset);
  const startMatch = before.match(/(?:[.!?]["'”’)]?\s+|\n\s*)(?=[^.!?\n]*$)/);
  const start = startMatch ? startMatch.index! + startMatch[0].length : 0;
  const endMatch = after.match(/[.!?](?=["'”’)]?(?:\s|$))|\n/);
  const end = endMatch ? offset + endMatch.index! + (endMatch[0] === '\n' ? 0 : 1) : text.length;
  return text.slice(start, end).replace(/\s+/g, ' ').trim().slice(0, 400);
}

/** A title for a reading: the one given, or the first words of the text. */
export function readingTitle(reading: { title?: string; text: string }): string {
  if (reading.title?.trim()) return reading.title.trim();
  const words = reading.text.trim().split(/\s+/).slice(0, 8).join(' ');
  return words.length < reading.text.trim().length ? `${words}...` : words;
}

export { fitReading } from './fit';
