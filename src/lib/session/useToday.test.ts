import { describe, expect, it } from 'vitest';
import type { EventBody } from '../events/types';
import { replay } from '../state/reducer';
import { emptyState, type State, type UserWord } from '../state/state';
import { makeEvent } from '../testing/factories';
import { pendingCheckIn, pickUseToday, timesUsed } from './useToday';

/** A word at the Use stage: production well remembered, a sentence accepted. */
function atUse(entryId: string): UserWord {
  const memory = {
    stability: 20,
    difficulty: 5,
    firstReview: 0,
    lastReview: 0,
    reps: 5,
    lapses: 0,
  };
  return {
    entryId,
    addedAt: 0,
    source: 'bank',
    status: 'active',
    contexts: [],
    notes: {},
    reviews: { recognition: [], production: [] },
    memory: { recognition: memory, production: memory },
    sentences: [{ t: 0, exercise: 'U1', text: 'x', accepted: true }],
  };
}

function stateWith(ids: string[], ...bodies: EventBody[]): State {
  const base = replay(bodies.map((b, i) => makeEvent(b, { t: i + 1 })));
  return { ...emptyState(), ...base, words: Object.fromEntries(ids.map((id) => [id, atUse(id)])) };
}

describe('use it today', () => {
  it('picks two words at Use, the ones set longest ago first', () => {
    const ids = ['a#n', 'b#n', 'c#n'];
    const fresh = stateWith(ids);
    expect(pickUseToday(fresh, 100, 0)).toHaveLength(2);
    const after = stateWith(ids, { type: 'use_today_set', day: 99, entryIds: ['a#n', 'b#n'] });
    expect(pickUseToday(after, 100, 0)[0]).toBe('c#n');
  });

  it('asks yesterday about the words set then, until answered', () => {
    const ids = ['a#n', 'b#n'];
    const set: EventBody = { type: 'use_today_set', day: 99, entryIds: ids };
    expect(pendingCheckIn(stateWith(ids, set), 100)).toEqual({ day: 99, entryIds: ids });
    const answered = stateWith(
      ids,
      set,
      { type: 'use_logged', entryId: 'a#n', day: 99, used: true },
      { type: 'use_logged', entryId: 'b#n', day: 99, used: false },
    );
    expect(pendingCheckIn(answered, 100)).toBeNull();
    expect(timesUsed(answered, 'a#n')).toBe(1);
    expect(timesUsed(answered, 'b#n')).toBe(0);
    // A check-in lapses quietly after three days.
    expect(pendingCheckIn(stateWith(ids, set), 104)).toBeNull();
  });

  it('keeps the first set recorded for a day', () => {
    const state = stateWith(
      [],
      { type: 'use_today_set', day: 5, entryIds: ['a#n'] },
      { type: 'use_today_set', day: 5, entryIds: ['z#n'] },
    );
    expect(state.useToday[5]).toEqual(['a#n']);
  });
});
