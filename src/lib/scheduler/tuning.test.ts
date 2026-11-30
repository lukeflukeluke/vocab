import { default_w } from 'ts-fsrs';
import { describe, expect, it } from 'vitest';
import type { Rating, VocabEvent } from '../events/types';
import { seededRandom } from '../random';
import { replay } from '../state/reducer';
import { makeEvent } from '../testing/factories';
import { DAY_MS, dueTime, remember, retrievability, type Memory } from './memory';
import {
  logLoss,
  trainingData,
  tune,
  tuningDue,
  TUNE_MIN_REVIEWS,
  type TrainingData,
} from './tuning';

/**
 * A learner whose memory follows `truth` (FSRS weights): words reviewed when the default
 * model says they are due, each answer drawn from the true chance of recall.
 */
function learner(truth: readonly number[], words: number, reviews: number, seed = 1): TrainingData {
  const random = seededRandom(seed);
  const sequences: TrainingData['sequences'] = [];
  let scored = 0;
  for (let i = 0; i < words; i++) {
    let model: Memory | null = null;
    let real: Memory | null = null;
    let t = i * 3_600_000;
    const seq: { t: number; rating: Rating }[] = [];
    for (let r = 0; r < reviews; r++) {
      const recalled = real ? random() < retrievability(real, t) : random() < 0.6;
      const rating: Rating = recalled ? 3 : 1;
      seq.push({ t, rating });
      if (real) scored += 1;
      model = remember(model, t, rating);
      real = remember(real, t, rating, truth);
      t = Math.max(dueTime(model, 0.9), t + DAY_MS);
    }
    sequences.push(seq);
  }
  return { sequences, scored };
}

describe('personal FSRS tuning', () => {
  it('fits a learner who forgets faster than the defaults expect, and keeps the fit', async () => {
    const truth = [...default_w];
    for (const i of [0, 1, 2, 3]) truth[i] = default_w[i]! * 0.35; // weaker first memories
    truth[8] = default_w[8]! * 0.8; // slower growth
    const data = learner(truth, 250, 7);
    expect(data.scored).toBeGreaterThan(1400);
    const started = performance.now();
    const result = await tune(data);
    const seconds = (performance.now() - started) / 1000;
    expect(result.better).toBe(true);
    expect(result.lossAfter).toBeLessThan(result.lossBefore * 0.99);
    expect(result.w[2]!).toBeLessThan(default_w[2]!); // first-review stability came down
    expect(seconds).toBeLessThan(30);
  }, 60_000);

  it('leaves a learner who matches the defaults alone', async () => {
    const data = learner(default_w, 120, 6, 7);
    const result = await tune(data, default_w, undefined, 1);
    expect(result.better).toBe(false);
    expect(result.lossBefore).toBeGreaterThan(0);
    expect(logLoss(default_w, data)).toBeGreaterThan(0);
  }, 60_000);

  it('is due after 1,000 scored reviews, then every 30 days; replay uses the weights', () => {
    const events: VocabEvent[] = [];
    let t = 0;
    for (let i = 0; i < 260; i++) {
      const id = `w${i}#n`;
      events.push(makeEvent({ type: 'word_added', entryId: id, source: 'bank' }, { t: t++ }));
      for (let r = 0; r < 5; r++) {
        events.push(
          makeEvent(
            {
              type: 'review',
              entryId: id,
              track: 'recognition',
              exercise: 'R1',
              correct: true,
              rating: 3,
              ms: 3000,
              hintsUsed: 0,
            },
            { t: i * 1000 + r * 3 * DAY_MS },
          ),
        );
      }
    }
    const state = replay(events);
    const now = 20 * DAY_MS;
    expect(trainingData(state).scored).toBeGreaterThanOrEqual(TUNE_MIN_REVIEWS);
    expect(tuningDue(state, now)).toBe(true);

    const w = [...default_w];
    w[2] = 1;
    const tuned = replay([
      ...events,
      makeEvent(
        { type: 'fsrs_tuned', w, reviews: 1040, lossBefore: 0.4, lossAfter: 0.3 },
        { t: now },
      ),
    ]);
    expect(tuningDue(tuned, now + 29 * DAY_MS)).toBe(false);
    expect(tuningDue(tuned, now + 30 * DAY_MS)).toBe(true);
    expect(tuned.weights).toEqual(w);
    // Every memory was rebuilt with the new weights, from the first review.
    const before = state.words['w0#n']!.memory.recognition!;
    const after = tuned.words['w0#n']!.memory.recognition!;
    expect(after.decay).toBe(w[20]);
    expect(after.stability).not.toBe(before.stability);
    expect(tuned.tunings).toEqual([
      { t: now, reviews: 1040, lossBefore: 0.4, lossAfter: 0.3, kept: true },
    ]);
  });
});
