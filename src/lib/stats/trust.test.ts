import { describe, expect, it } from 'vitest';
import type { VocabEvent } from '../events/types';
import { replay } from '../state/reducer';
import { makeEvent } from '../testing/factories';
import { added, at, DAY0, introduced, reviewed } from '../testing/history';
import { calibration, productionGap, selfGradingTrusted, timeCheckIn } from './trust';

const r3 = (id: string, t: number, correct = true) =>
  makeEvent(
    {
      type: 'review',
      entryId: id,
      track: 'recognition',
      exercise: 'R3',
      correct,
      rating: correct ? 3 : 1,
      ms: 2000,
      hintsUsed: 0,
    },
    { t },
  );

describe('production gap', () => {
  it('lists words you recognise but cannot yet produce, strongest first', () => {
    const state = replay([
      ...introduced('a#n', 0),
      reviewed('a#n', 'recognition', at(3), 3),
      ...introduced('b#n', 0),
      reviewed('b#n', 'recognition', at(2), 3),
      reviewed('b#n', 'recognition', at(9), 3),
      ...introduced('c#n', 0), // recognition still too weak
      ...introduced('d#n', 0),
      reviewed('d#n', 'recognition', at(2), 3),
      reviewed('d#n', 'production', at(5), 3),
      reviewed('d#n', 'production', at(12), 3), // production over 10 days
    ]);
    expect(productionGap(state)).toEqual(['b#n', 'a#n']);
  });
});

describe('self-grading calibration', () => {
  it('counts "Got it" answers confirmed by the next objective check', () => {
    const events: VocabEvent[] = [];
    for (let i = 0; i < 10; i++) {
      const id = `w${i}#n`;
      events.push(
        ...introduced(id, 0),
        r3(id, at(3)),
        reviewed(id, 'recognition', at(9), i < 7 ? 3 : 1),
      );
    }
    events.push(r3('w0#n', at(20))); // no check after it yet
    const c = calibration(replay(events));
    expect(c).toEqual({ checked: 10, confirmed: 7 });
    expect(selfGradingTrusted(c)).toBe(false);
    expect(selfGradingTrusted({ checked: 9, confirmed: 0 })).toBe(true);
    expect(selfGradingTrusted({ checked: 10, confirmed: 8 })).toBe(true);
  });
});

describe('time check-in', () => {
  /** Reviews on the given days, `perDay` each, `seconds` per answer. */
  const study = (days: number[], perDay: number, seconds: number) => [
    added('w#n', 0),
    ...days.flatMap((day) =>
      Array.from({ length: perDay }, (_, i) =>
        reviewed('w#n', 'recognition', at(day) + i * 60_000, 3, seconds * 1000),
      ),
    ),
  ];
  const fortnight = Array.from({ length: 20 }, (_, i) => i);

  it('suggests more time when sessions keep running over', () => {
    // 40 answers of 30 s (+3 s each) = 22 minutes a day against 15.
    const check = timeCheckIn(replay(study(fortnight, 40, 30)), DAY0 + 20, 0)!;
    expect(check).toMatchObject({ reason: 'running-over', minutes: 15, suggested: 20 });
    expect(check.averageMinutes).toBe(22);
    expect(check.newWordsSuggested).toBeGreaterThan(check.newWordsNow);
  });

  it('suggests less when days are skipped, and nothing when all is well', () => {
    const fewDays = [0, 1, 2, 8, 12, 15, 18];
    expect(timeCheckIn(replay(study(fewDays, 20, 30)), DAY0 + 20, 0)).toMatchObject({
      reason: 'skipping',
      suggested: 10,
    });
    // About 15 minutes every day: no check-in.
    expect(timeCheckIn(replay(study(fortnight, 27, 30)), DAY0 + 20, 0)).toBeNull();
    // Too soon to judge.
    expect(timeCheckIn(replay(study(fortnight, 40, 30)), DAY0 + 10, 0)).toBeNull();
  });

  it('waits two weeks after an answer', () => {
    const events = [
      ...study(fortnight, 40, 30),
      makeEvent(
        { type: 'time_checkin', day: DAY0 + 20, minutes: 15, changed: false },
        { t: at(20, 21) },
      ),
    ];
    expect(timeCheckIn(replay(events), DAY0 + 21, 0)).toBeNull();
  });
});
