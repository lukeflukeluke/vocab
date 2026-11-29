import { stageOf } from '../scheduler/stages';
import type { State } from '../state/state';
import { seedOf } from './exercises';

// "Use it today" (U2, PLAN 5): two words a day to use for real, in conversation, texts or
// writing, from the Use stage on; the next day, "Did you?". The words picked for a day are
// recorded the first time Today shows them (use_today_set), so both devices agree and the
// check-in asks about the same words.

export const USE_TODAY_COUNT = 2;
/** A check-in stays open this many days, then lapses quietly. */
export const CHECK_IN_DAYS = 3;

/**
 * Two words at Use or Owned for `day`: the ones set longest ago (or never) first, the rest
 * shuffled by the day so the same pair does not keep coming back.
 */
export function pickUseToday(state: State, day: number, tz: number): string[] {
  const lastSet = new Map<string, number>();
  for (const [d, ids] of Object.entries(state.useToday)) {
    for (const id of ids) lastSet.set(id, Math.max(lastSet.get(id) ?? -1, Number(d)));
  }
  return Object.values(state.words)
    .filter((w) => {
      const stage = stageOf(w, day, tz);
      return stage === 'use' || stage === 'owned';
    })
    .map((w) => w.entryId)
    .sort(
      (a, b) =>
        (lastSet.get(a) ?? -1) - (lastSet.get(b) ?? -1) ||
        seedOf(`${day}:${a}`) - seedOf(`${day}:${b}`),
    )
    .slice(0, USE_TODAY_COUNT);
}

/** The earlier day still waiting for its "Did you use it?" answers, if any. */
export function pendingCheckIn(
  state: State,
  today: number,
): { day: number; entryIds: string[] } | null {
  const days = Object.keys(state.useToday)
    .map(Number)
    .filter((d) => d < today && today - d <= CHECK_IN_DAYS)
    .sort((a, b) => b - a);
  for (const day of days) {
    const open = state.useToday[day]!.filter(
      (id) => state.words[id] && state.useLog[`${day}:${id}`] === undefined,
    );
    if (open.length) return { day, entryIds: open };
  }
  return null;
}

/** Times you said you used a word, for the word page and Progress. */
export function timesUsed(state: State, entryId: string): number {
  return Object.entries(state.useLog).filter(([k, used]) => used && k.endsWith(`:${entryId}`))
    .length;
}
