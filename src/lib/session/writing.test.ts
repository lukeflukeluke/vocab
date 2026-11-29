import { describe, expect, it } from 'vitest';
import type { EventBody } from '../events/types';
import { replay } from '../state/reducer';
import { sampleBank } from '../testing/bank';
import { makeEvent } from '../testing/factories';
import { introduced } from '../testing/history';
import { journal, modelSentences, reviewRequest, wordUsed, writingTask } from './writing';

const bank = sampleBank();
const entry = bank.entries.find((e) => e.forms.length > 0)!;
const id = entry.id;

function wordWith(...bodies: EventBody[]) {
  return replay([
    ...introduced(id, 0),
    ...bodies.map((b, i) => makeEvent(b, { t: 10_000_000_000_000 + i })),
  ]).words[id]!;
}

const wrote = (exercise: string, accepted: boolean): EventBody => ({
  type: 'sentence_written',
  entryId: id,
  exercise,
  text: `A sentence with ${entry.headword}.`,
  accepted,
});

describe('writing tasks', () => {
  it('sets U1 in an essay on one of your subjects, the same every time for a seed', () => {
    const word = wordWith();
    const tasks = Array.from({ length: 12 }, (_, i) =>
      writingTask(entry, word, ['history'], `seed-${i}`),
    );
    expect(tasks.every((t) => t.exercise === 'U1')).toBe(true);
    expect(tasks.some((t) => t.prompt.includes('history essay'))).toBe(true);
    for (const t of tasks) expect(t.prompt).toContain(entry.headword);
    expect(writingTask(entry, word, ['history'], 'x')).toEqual(
      writingTask(entry, word, ['history'], 'x'),
    );
  });

  it('takes turns with U3 when the entry has a pair', () => {
    const withPair = {
      ...entry,
      academic: { casual: 'It kind of backs it up.', model: `It ${entry.headword}s it.` },
    };
    const afterU1 = wordWith(wrote('U1', false));
    expect(writingTask(withPair, afterU1, [], 's')).toEqual({
      exercise: 'U3',
      prompt: 'It kind of backs it up.',
    });
    expect(writingTask(entry, afterU1, [], 's').exercise).toBe('U1');
  });

  it('checks the sentence uses the word, in any form', () => {
    expect(wordUsed(`Yesterday she ${entry.forms[0]} it.`, entry)).toBe(entry.forms[0]);
    expect(wordUsed('A sentence without it.', entry)).toBeNull();
  });

  it('offers three model sentences, the U3 model first', () => {
    expect(modelSentences(entry, 'U1')).toHaveLength(3);
    const withPair = { ...entry, academic: { casual: 'c', model: 'The model answer.' } };
    expect(modelSentences(withPair, 'U3')[0]).toBe('The model answer.');
  });

  it('keeps accepted sentences in the journal, newest first, and builds a review request', () => {
    const word = wordWith(wrote('U1', false), wrote('U1', true), wrote('U3', true));
    const lines = journal([word]);
    expect(lines.map((l) => l.exercise)).toEqual(['U3', 'U1']);
    const text = reviewRequest(lines, () => entry.headword);
    expect(text).toContain(`1. ${entry.headword}: A sentence with`);
  });
});
