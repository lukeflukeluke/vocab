import { CLAMP_PARAMETERS, default_w, W17_W18_Ceiling } from 'ts-fsrs';
import type { Rating } from '../events/types';
import type { State } from '../state/state';
import { DAY_MS, remember, retrievability, type Memory, type Weights } from './memory';

// Personal FSRS tuning (PLAN 10, ROADMAP S15). FSRS predicts the chance you recall a word
// when it comes up; with enough of your own reviews, its 21 weights can be fitted to how
// your memory actually behaves. ts-fsrs has no optimiser, so this is a small one:
// coordinate search over the weights, within the ranges FSRS allows, scoring each set by
// log loss (how surprised the model was by each real review), with a gentle pull towards
// the defaults so a thin history cannot drag the model somewhere strange.
//
// The result is a `fsrs_tuned` event; replay then uses those weights for every review.

/** Scored reviews needed before the first tuning. */
export const TUNE_MIN_REVIEWS = 1000;
/** Days between tunings. */
export const RETUNE_DAYS = 30;
/** New weights are kept only if they predict this much better (relative). */
export const MIN_IMPROVEMENT = 0.01;
/** Most scored reviews used, the most recent words' first. */
const MAX_REVIEWS = 5000;
/** A review counts when it comes at least this long after the one before. */
const SCORED_GAP_MS = 12 * 3_600_000;
const PULL = 0.02;

type Sequence = { t: number; rating: Rating }[];

export interface TrainingData {
  sequences: Sequence[];
  /** Reviews that are scored (the first, and those within 12 hours, only update memory). */
  scored: number;
}

/** Each word's reviews per track, oldest first: what the model is fitted to. */
export function trainingData(state: State): TrainingData {
  const sequences: Sequence[] = [];
  for (const word of Object.values(state.words)) {
    for (const track of ['recognition', 'production'] as const) {
      const reviews = word.reviews[track];
      if (reviews.length >= 2) sequences.push(reviews.map((r) => ({ t: r.t, rating: r.rating })));
    }
  }
  // The most recent histories first, up to MAX_REVIEWS scored reviews.
  sequences.sort((a, b) => b.at(-1)!.t - a.at(-1)!.t);
  const kept: Sequence[] = [];
  let scored = 0;
  for (const seq of sequences) {
    const n = scoredIn(seq);
    if (!n) continue;
    if (scored + n > MAX_REVIEWS && kept.length) break;
    kept.push(seq);
    scored += n;
  }
  return { sequences: kept, scored };
}

function scoredIn(seq: Sequence): number {
  let n = 0;
  for (let i = 1; i < seq.length; i++) if (seq[i]!.t - seq[i - 1]!.t >= SCORED_GAP_MS) n += 1;
  return n;
}

/** Average log loss of the weights on the data: lower means better predictions. */
export function logLoss(w: Weights, data: TrainingData): number {
  let total = 0;
  let n = 0;
  for (const seq of data.sequences) {
    let memory: Memory | null = null;
    for (const r of seq) {
      if (memory && r.t - memory.lastReview >= SCORED_GAP_MS) {
        const p = Math.min(1 - 1e-6, Math.max(1e-6, retrievability(memory, r.t)));
        total -= r.rating > 1 ? Math.log(p) : Math.log(1 - p);
        n += 1;
      }
      memory = remember(memory, r.t, r.rating, w);
    }
  }
  return n ? total / n : 0;
}

const BOUNDS = CLAMP_PARAMETERS(W17_W18_Ceiling, true) as [number, number][];

/** Log loss plus the pull towards the defaults. */
function objective(w: Weights, data: TrainingData): number {
  let pull = 0;
  w.forEach((v, i) => {
    const [lo, hi] = BOUNDS[i]!;
    pull += ((v - default_w[i]!) / (hi - lo || 1)) ** 2;
  });
  return logLoss(w, data) + PULL * pull;
}

export interface TuneResult {
  w: number[];
  /** Log loss on the held-out reviews, before and after. */
  lossBefore: number;
  lossAfter: number;
  /** Whether the new weights predict the held-out reviews better enough to keep. */
  better: boolean;
}

/** Every fifth history is held out: the fit must also predict reviews it did not see. */
function split(data: TrainingData): { fit: TrainingData; check: TrainingData } {
  const pick = (keep: (i: number) => boolean): TrainingData => {
    const sequences = data.sequences.filter((_, i) => keep(i));
    return { sequences, scored: sequences.reduce((n, s) => n + scoredIn(s), 0) };
  };
  return { fit: pick((i) => i % 5 !== 4), check: pick((i) => i % 5 === 4) };
}

/**
 * Fits the weights to your reviews, starting from `start` (your current weights or the
 * defaults), and judges them on held-out reviews. `pause` is awaited between trials so
 * the app stays responsive.
 */
export async function tune(
  data: TrainingData,
  start: Weights = default_w,
  pause: () => Promise<void> = () => Promise.resolve(),
  passes = 4,
): Promise<TuneResult> {
  const { fit, check } = split(data);
  let w = [...start];
  let best = objective(w, fit);
  let step = 0.08;
  for (let pass = 0; pass < passes; pass++) {
    for (let i = 0; i < w.length; i++) {
      const [lo, hi] = BOUNDS[i]!;
      // Initial stabilities span 0.001 to 100 days: search them by ratio, the rest by range.
      const trials =
        i < 4
          ? [w[i]! * (1 + 4 * step), w[i]! / (1 + 4 * step)]
          : [w[i]! + step * (hi - lo), w[i]! - step * (hi - lo)];
      for (const value of trials) {
        const candidate = [...w];
        candidate[i] = Math.min(hi, Math.max(lo, value));
        if (candidate[i] === w[i]) continue;
        await pause();
        const score = objective(candidate, fit);
        if (score < best) {
          best = score;
          w = candidate;
          break;
        }
      }
    }
    step /= 2;
  }
  const rounded = w.map((v) => Number(v.toFixed(4)));
  const lossBefore = logLoss(start, check);
  const lossAfter = logLoss(rounded, check);
  return {
    w: rounded,
    lossBefore,
    lossAfter,
    better: lossAfter < lossBefore * (1 - MIN_IMPROVEMENT),
  };
}

/** Whether a tuning should run now: enough reviews, and none in the last 30 days. */
export function tuningDue(state: State, now: number, data = trainingData(state)): boolean {
  if (data.scored < TUNE_MIN_REVIEWS) return false;
  const last = state.tunings.at(-1);
  return !last || now - last.t >= RETUNE_DAYS * DAY_MS;
}
