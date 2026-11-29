import { describe, expect, it } from 'vitest';
import type { PlacementResult } from '../events/types';
import { replay } from '../state/reducer';
import { sampleBank } from '../testing/bank';
import { makeEvent } from '../testing/factories';
import { introduced } from '../testing/history';
import { countMarks, fitReading, formIndex, markText, readingTitle, sentenceAt } from './reading';

const bank = sampleBank();
const index = formIndex(bank);
const text =
  'The link was tenuous. Critics posited a cause, and the evidence corroborates it.\nThe laconic reply said nothing.';

describe('markText', () => {
  it('marks words you are learning and new bank words, in any form', () => {
    const state = replay([...introduced('tenuous#adj', 0), ...introduced('posit#v', 0)]);
    const tokens = markText(text, index, state);
    const marked = tokens.filter((t) => t.mark).map((t) => [t.text, t.mark, t.entryId]);
    expect(marked).toEqual([
      ['tenuous', 'learning', 'tenuous#adj'],
      ['posited', 'learning', 'posit#v'],
      ['corroborates', 'new', 'corroborate#v'],
      ['laconic', 'new', 'laconic#adj'],
    ]);
    expect(countMarks(tokens)).toEqual({ learning: 2, new: 2 });
    // The tokens put back together are the text.
    expect(tokens.map((t) => t.text).join('')).toBe(text);
  });

  it('leaves out words you know and bands your placement says you know', () => {
    const known = replay([
      makeEvent({ type: 'word_added', entryId: 'laconic#adj', source: 'bank' }, { t: 1 }),
      makeEvent({ type: 'word_status_set', entryId: 'laconic#adj', status: 'known' }, { t: 2 }),
    ]);
    expect(markText(text, index, known).find((t) => t.text === 'laconic')!.mark).toBeUndefined();

    const band = bank.byId.get('corroborate#v')!.band!;
    const result = { bands: [{ band, known: 0.99 }] } as unknown as PlacementResult;
    const placed = { ...replay([]), placements: [{ t: 1, result }] } as unknown as ReturnType<
      typeof replay
    >;
    expect(markText(text, index, placed).find((t) => t.text === 'corroborates')!.mark).toBe(
      undefined,
    );
  });
});

describe('reading helpers', () => {
  it('finds the sentence around a word', () => {
    expect(sentenceAt(text, text.indexOf('posited'))).toBe(
      'Critics posited a cause, and the evidence corroborates it.',
    );
    expect(sentenceAt(text, text.indexOf('laconic'))).toBe('The laconic reply said nothing.');
    expect(sentenceAt(text, 5)).toBe('The link was tenuous.');
  });

  it('cuts long texts to fit one event, at a sentence', () => {
    const long = 'A short sentence here. '.repeat(1000);
    const fitted = fitReading(long);
    expect(fitted.cut).toBe(true);
    expect(fitted.text.length).toBeLessThanOrEqual(12_000);
    expect(fitted.text.endsWith('here.')).toBe(true);
    const quotes = '"'.repeat(12_000);
    expect(JSON.stringify(fitReading(quotes).text).length).toBeLessThanOrEqual(16_000);
    expect(fitReading(' short ')).toEqual({ text: 'short', cut: false });
  });

  it('titles a reading by its first words when it has no title', () => {
    expect(readingTitle({ text: 'One two three four five six seven eight nine ten' })).toBe(
      'One two three four five six seven eight...',
    );
    expect(readingTitle({ title: ' Mine ', text: 'x' })).toBe('Mine');
  });

  it('keeps readings and counts words seen in the wild', () => {
    const state = replay([
      makeEvent({ type: 'reading_added', text: 'Hello.', source: 'app' }, { id: 'r1', t: 1 }),
      makeEvent({ type: 'seen_in_wild', entryId: 'posit#v', readingId: 'r1' }, { t: 2 }),
      makeEvent({ type: 'seen_in_wild', entryId: 'posit#v' }, { t: 3 }),
      makeEvent({ type: 'reading_archived', readingId: 'r1' }, { t: 4 }),
    ]);
    expect(state.readings.r1).toMatchObject({ text: 'Hello.', archived: true });
    expect(state.seen['posit#v']).toBe(2);
  });
});
