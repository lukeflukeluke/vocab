import { studyDay } from '../scheduler/day';
import { answerSeconds, newWordsFor, WORD_PAGE_SECONDS } from '../scheduler/budget';
import { productionUnlocked, WRITING_READY_STABILITY } from '../scheduler/stages';
import type { State } from '../state/state';

// Progress you can trust, part two (PLAN 10, ROADMAP S14): the production gap, how well
// your self-grading matches the objective checks, and the fortnightly time check-in
// (PLAN 6.7). Pure; worked out from state.

/** Words you recognise (production open) but cannot yet produce (production under 10 days). */
export function productionGap(state: State): string[] {
  return Object.values(state.words)
    .filter(
      (w) =>
        w.status === 'active' &&
        productionUnlocked(w) &&
        (w.memory.production?.stability ?? 0) < WRITING_READY_STABILITY,
    )
    .sort(
      (a, b) =>
        (b.memory.recognition?.stability ?? 0) - (a.memory.recognition?.stability ?? 0) ||
        a.entryId.localeCompare(b.entryId),
    )
    .map((w) => w.entryId);
}

/** Below this share of "Got it" confirmed by the next objective check, you are generous. */
export const CALIBRATION_OK = 0.8;
/** Self-grades needed before the calibration is judged. */
export const CALIBRATION_MIN = 10;

export interface Calibration {
  /** "Got it" self-grades (R3) followed by an objective check of the same word. */
  checked: number;
  /** ...where that check was passed. */
  confirmed: number;
}

/** How often your "Got it" on quick recall (R3) holds up on the next objective check. */
export function calibration(state: State): Calibration {
  let checked = 0;
  let confirmed = 0;
  for (const word of Object.values(state.words)) {
    const reviews = word.reviews.recognition;
    reviews.forEach((r, i) => {
      if (r.exercise !== 'R3' || !r.correct) return;
      const next = reviews.slice(i + 1).find((x) => x.exercise !== 'R3');
      if (!next) return;
      checked += 1;
      if (next.correct) confirmed += 1;
    });
  }
  return { checked, confirmed };
}

/** False when your self-grading has proved generous: quick mode then asks R1 instead. */
export function selfGradingTrusted(c: Calibration): boolean {
  return c.checked < CALIBRATION_MIN || c.confirmed / c.checked >= CALIBRATION_OK;
}

// ---------------------------------------------------------------------------------------
// The fortnightly time check-in (PLAN 6.7).

export const CHECK_IN_EVERY_DAYS = 14;

export interface TimeCheckIn {
  /** Study days in the last 14. */
  daysStudied: number;
  /** Average minutes on the days you studied. */
  averageMinutes: number;
  /** Your daily minutes now (weekday setting). */
  minutes: number;
  /** The time suggested instead. */
  suggested: number;
  reason: 'running-over' | 'skipping' | 'finishing-early';
  newWordsNow: number;
  newWordsSuggested: number;
}

/** Minutes spent on each study day: answer times plus reading each new word's page. */
export function minutesByDay(state: State, tz: number): Map<number, number> {
  const seconds = new Map<number, number>();
  const add = (day: number, s: number) => seconds.set(day, (seconds.get(day) ?? 0) + s);
  for (const word of Object.values(state.words)) {
    for (const r of [...word.reviews.recognition, ...word.reviews.production]) {
      add(studyDay(r.t, tz), answerSeconds(r.ms));
    }
    const met = word.memory.recognition?.firstReview;
    if (met !== undefined) add(studyDay(met, tz), WORD_PAGE_SECONDS);
  }
  return new Map([...seconds].map(([day, s]) => [day, s / 60]));
}

const roundTo5 = (n: number) => Math.min(45, Math.max(5, Math.round(n / 5) * 5));

/**
 * A suggestion every two weeks, if the last two weeks show a mismatch: running over
 * (25% or more beyond your time), skipping (fewer than 9 of 14 days: a shorter daily time
 * is easier to keep), or finishing early (under 60% of your time, every day). Null when
 * all is well, when it is too soon, or when you have answered one in the last 14 days.
 */
export function timeCheckIn(state: State, today: number, tz: number): TimeCheckIn | null {
  const last = state.timeCheckIns.at(-1);
  if (last !== undefined && today - last < CHECK_IN_EVERY_DAYS) return null;
  const byDay = minutesByDay(state, tz);
  const firstDay = Math.min(...byDay.keys());
  if (!byDay.size || today - firstDay < CHECK_IN_EVERY_DAYS) return null;

  const window = [...byDay].filter(([day]) => day < today && day >= today - CHECK_IN_EVERY_DAYS);
  const daysStudied = window.length;
  if (!daysStudied) return null;
  const averageMinutes = window.reduce((sum, [, m]) => sum + m, 0) / daysStudied;
  // Weekdays' time: the one the check-in would change.
  const minutes = Math.min(45, Math.max(5, state.settings.dailyMinutes));

  let reason: TimeCheckIn['reason'] | null = null;
  let suggested = minutes;
  if (daysStudied < 9 && minutes > 5) {
    reason = 'skipping';
    suggested = roundTo5(minutes - 5);
  } else if (averageMinutes >= minutes * 1.25) {
    reason = 'running-over';
    suggested = roundTo5(averageMinutes);
  } else if (daysStudied >= 12 && averageMinutes < minutes * 0.6 && minutes > 5) {
    reason = 'finishing-early';
    suggested = roundTo5(averageMinutes);
  }
  if (!reason || suggested === minutes) return null;
  return {
    daysStudied,
    averageMinutes: Math.round(averageMinutes),
    minutes,
    suggested,
    reason,
    newWordsNow: newWordsFor(minutes),
    newWordsSuggested: newWordsFor(suggested),
  };
}
