import { formsOf, type BankEntry } from '../content/bank';
import { formIn } from '../content/capture';
import { seededRandom } from '../random';
import type { UserWord } from '../state/state';
import { seedOf } from './exercises';

// Writing tasks (PLAN 5, Usage; 3.6). U1: write your own sentence, set in an essay on one
// of your subjects when you have given some. U3, "Make it academic": rewrite a casual
// sentence in essay register with the word. They take turns where the entry has a U3
// pair. The free check (PLAN 12) is a short self-check list and model sentences.

export interface WritingTask {
  exercise: 'U1' | 'U3';
  prompt: string;
}

const POS_PROMPTS: Record<string, string[]> = {
  n: [
    'Write a sentence about something in your own life that shows {w}.',
    'Write a sentence about a book, film or event you know, using {w}.',
  ],
  v: [
    'Write a sentence about something you, or someone you know, did, using {w}.',
    'Write a sentence about a debate or argument you have heard, using {w}.',
  ],
  adj: [
    'Describe someone or something you know using {w}.',
    'Write a sentence about a place, idea or decision, using {w}.',
  ],
  adv: ['Write a sentence about how someone did something, using {w}.'],
};
const SUBJECT_PROMPT = 'Use {w} in a sentence you could put in a {s} essay.';
const GENERAL_ESSAY = 'Use {w} in a sentence you could put in an essay.';

/** Which task a word gets, and its prompt. `seed` keeps it the same if the screen redraws. */
export function writingTask(
  entry: BankEntry,
  word: UserWord,
  subjects: readonly string[],
  seed: string,
): WritingTask {
  const last = word.sentences.at(-1)?.exercise;
  if (entry.academic && last === 'U1') {
    return { exercise: 'U3', prompt: entry.academic.casual };
  }
  const random = seededRandom(seedOf(seed));
  const fill = (template: string, subject = '') =>
    template.replace('{w}', entry.headword).replace('{s}', subject);
  // Essays (PLAN 3.6) most of the time, a personal prompt now and then.
  if (random() < 0.7) {
    const subject = subjects.length ? subjects[Math.floor(random() * subjects.length)]! : '';
    return { exercise: 'U1', prompt: fill(subject ? SUBJECT_PROMPT : GENERAL_ESSAY, subject) };
  }
  const options = POS_PROMPTS[entry.pos] ?? POS_PROMPTS.n!;
  return { exercise: 'U1', prompt: fill(options[Math.floor(random() * options.length)]!) };
}

/** The form of the word a sentence uses (any form, either spelling), or null. */
export function wordUsed(text: string, entry: BankEntry): string | null {
  return formIn(text, formsOf(entry));
}

/** The checks you tick before accepting your own sentence (PLAN 12). */
export const SELF_CHECKS = [
  'It uses the meaning taught here, not another sense.',
  'It is the right kind of word in this spot (a noun as a noun, and so on).',
  'A good writer could say it this way: natural word partners, no awkward fit.',
];

/**
 * Model sentences to compare with: the U3 model answer when there is one, then the
 * entry's academic and formal examples before the rest. Three in all.
 */
export function modelSentences(entry: BankEntry, exercise: 'U1' | 'U3'): string[] {
  const rank = (setting: string) => (setting === 'academic' ? 0 : setting === 'formal' ? 1 : 2);
  const examples = entry.examples
    .filter((x) => x.setting !== 'captured')
    .slice(1)
    .sort((a, b) => rank(a.setting) - rank(b.setting))
    .map((x) => x.text);
  const first = exercise === 'U3' && entry.academic ? [entry.academic.model] : [];
  return [...first, ...examples].slice(0, 3);
}

/** Your accepted sentences for the journal and "Copy for review", newest first. */
export interface JournalLine {
  entryId: string;
  t: number;
  exercise: string;
  text: string;
}

export function journal(words: readonly UserWord[]): JournalLine[] {
  return words
    .flatMap((w) =>
      w.sentences
        .filter((s) => s.accepted)
        .map((s) => ({ entryId: w.entryId, t: s.t, exercise: s.exercise, text: s.text })),
    )
    .sort((a, b) => b.t - a.t);
}

/** Text to paste into a Claude chat for feedback on sentences (PLAN 12, "Copy for review"). */
export function reviewRequest(
  lines: readonly JournalLine[],
  headword: (entryId: string) => string,
): string {
  const body = lines.map((l, i) => `${i + 1}. ${headword(l.entryId)}: ${l.text}`).join('\n');
  return [
    'I am building my academic vocabulary. Here are sentences I wrote using new words.',
    'For each one, tell me: is the meaning of the word right, is the grammar right, does it',
    'sound natural (word partners, register)? Give one short tip and an improved version.',
    '',
    body,
  ].join('\n');
}
