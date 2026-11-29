import { describe, expect, it } from 'vitest';
import { entryFromSense } from '../content/capture';
import { replay } from '../state/reducer';
import { feedbackKey } from '../state/state';
import { makeEvent } from '../testing/factories';
import { enrichedEntry } from './enrich';

const base = entryFromSense({
  headword: 'posit',
  pos: 'v',
  definition: 'assume as a basis for argument',
  context: 'She posited that the effect was real.',
  form: 'posited',
});

const answer = {
  sense: 'put forward as true',
  definition: 'To put forward an idea as true — a basis for argument.',
  register: 'formal',
  nuance: 'Formal and academic.',
  everyday: 'suggest',
  forms: ['posits', 'posited', 'positing', 'Not A Form!'],
  examples: [
    {
      text: 'The theory posits a link between sleep and memory.',
      form: 'posits',
      setting: 'academic',
    },
    { text: 'Few critics posit a single cause.', form: 'posit', setting: 'news' },
    {
      text: 'He posited, rather boldly, that the map was fake.',
      form: 'posited',
      setting: 'fiction',
    },
    { text: 'This sentence forgot the word.', form: 'posit', setting: 'formal' },
    { text: 'Positing a cause is easy.', form: 'Positing', setting: 'spaceship' },
  ],
  cloze: [
    { text: 'The model ___ that prices rise with demand.', answer: 'posits' },
    { text: 'No gap here.', answer: 'posit' },
    { text: 'They ___ a cause.', answer: 'claim' },
  ],
  misuse: [
    { text: 'She posited the parcel on the table.', why: 'Posit is for ideas, not objects.' },
  ],
  partners: ['posit a link', 'posit a link', 'posit that'],
  phrases: ['It has been posited that...'],
  family: ['positing'],
  synonyms: [
    { word: 'propose', vs: 'Propose is broader.' },
    { word: '', vs: 'x' },
  ],
  antonyms: [],
  confusables: [{ word: 'deposit', note: 'Put down money or things.' }],
};

describe('enrichedEntry', () => {
  it('keeps what fits the word and your own sentence, and drops the rest', () => {
    const entry = enrichedEntry(base, answer)!;
    expect(entry.id).toBe(base.id);
    expect(entry.byAi).toBe(true);
    expect(entry.definition).toBe('To put forward an idea as true, a basis for argument.');
    expect(entry.forms).toEqual(['posited', 'posits', 'positing']);
    // Your sentence first, then the AI's three good examples.
    expect(entry.examples.map((x) => x.setting)).toEqual([
      'captured',
      'academic',
      'news',
      'fiction',
    ]);
    expect(entry.cloze[0]).toEqual({
      text: 'The model ___ that prices rise with demand.',
      answer: 'posits',
    });
    expect(entry.cloze.at(-1)!.mine).toBe(true);
    expect(entry.cloze).toHaveLength(2);
    expect(entry.partners).toEqual(['posit a link', 'posit that']);
    expect(entry.synonyms).toEqual([{ word: 'propose', vs: 'Propose is broader.' }]);
    expect(entry.misuse).toHaveLength(1);
  });

  it('gives up when the answer has too few examples with the word', () => {
    expect(enrichedEntry(base, { ...answer, examples: answer.examples.slice(3) })).toBeNull();
    expect(enrichedEntry(base, 'nonsense')).toBeNull();
  });

  it('replaces a made entry once, and keeps AI feedback for the journal', () => {
    const better = enrichedEntry(base, answer)!;
    const state = replay([
      makeEvent({ type: 'entry_created', entry: base }, { t: 1 }),
      makeEvent({ type: 'entry_enriched', entry: better }, { t: 2 }),
      makeEvent({ type: 'entry_enriched', entry: { ...better, definition: 'Second.' } }, { t: 3 }),
      // An entry that was never made is not created by enriching.
      makeEvent({ type: 'entry_enriched', entry: { ...better, id: 'my:other#n.x' } }, { t: 4 }),
      makeEvent(
        {
          type: 'ai_feedback',
          entryId: base.id,
          text: ' She posited that it was real. ',
          feedback: {
            verdict: 'good',
            meaning: { ok: true, note: '' },
            grammar: { ok: true, note: '' },
            natural: { ok: true, note: '' },
            tip: 'Keep it up.',
            improved: 'She posited that it was real.',
          },
        },
        { t: 5 },
      ),
    ]);
    expect(state.entries[base.id]!.definition).toBe(better.definition);
    expect(state.entries['my:other#n.x']).toBeUndefined();
    expect(state.feedback[feedbackKey(base.id, 'She posited that it was real.')]!.tip).toBe(
      'Keep it up.',
    );
  });
});
