import type { Rating } from '../events/types';
import { dueTime, type Memory } from '../scheduler/memory';
import type { State } from '../state/state';
import { seedOf } from '../session/exercises';
import { seededRandom } from '../random';
import type { Root, RootKind } from './types';

// Roots (PLAN 9, ROADMAP S13): each root has its own recognition track (FSRS memory from
// `root_review` events), practised in short sessions of "what does it mean?" and, once a
// root has been met twice, "decode it" (work out a less familiar word from its parts).
// Pure functions; the UI passes in the root list and the time.

/** New roots offered in one practice. */
export const NEW_ROOTS = 4;
/** Most reviews in one practice. */
export const MAX_ROOT_REVIEWS = 12;
/** Stability (days) at which a root counts as known in the explorer. */
export const ROOT_KNOWN_DAYS = 21;

export interface RootProgress {
  memory: Memory;
  reviews: { t: number; exercise: 'M' | 'D'; correct: boolean }[];
}

/** The rating for an answer: right is Good, wrong is Again. */
export const rootRating = (correct: boolean): Rating => (correct ? 3 : 1);

/**
 * The order to meet new roots in: prefixes, roots and suffixes taken in turn (two roots
 * for each prefix and suffix, since there are more of them), keeping the file's order.
 */
export function learningOrder(roots: readonly Root[]): Root[] {
  const by = (kind: RootKind) => roots.filter((r) => r.kind === kind);
  const queues = { prefix: by('prefix'), root: by('root'), suffix: by('suffix') };
  const pattern: RootKind[] = ['prefix', 'root', 'root', 'suffix'];
  const out: Root[] = [];
  while (out.length < roots.length) {
    for (const kind of pattern) {
      const next = queues[kind].shift();
      if (next) out.push(next);
    }
  }
  return out;
}

export type RootStatus = 'new' | 'learning' | 'known';

export function rootStatus(progress: RootProgress | undefined): RootStatus {
  if (!progress) return 'new';
  return progress.memory.stability >= ROOT_KNOWN_DAYS ? 'known' : 'learning';
}

/** Roots due for review at `now`, most overdue first. */
export function rootsDue(state: State, now: number): string[] {
  const retention = state.settings.targetRetention;
  return Object.entries(state.roots)
    .map(([id, p]) => ({ id, due: dueTime(p.memory, retention) }))
    .filter((x) => x.due <= now)
    .sort((a, b) => a.due - b.due)
    .map((x) => x.id);
}

export interface RootStep {
  kind: 'meaning' | 'decode';
  rootId: string;
  /** Unique within the practice; also seeds the option order. */
  key: string;
}

/**
 * A practice: due roots first (decode for roots met at least twice, taking turns with
 * the meaning question), then up to NEW_ROOTS new ones when there is room.
 */
export function buildRootPractice(state: State, roots: readonly Root[], now: number): RootStep[] {
  const known = new Set(roots.map((r) => r.id));
  const due = rootsDue(state, now)
    .filter((id) => known.has(id))
    .slice(0, MAX_ROOT_REVIEWS);
  const steps: RootStep[] = due.map((rootId) => {
    const reviews = state.roots[rootId]!.reviews;
    const decode = reviews.length >= 2 && reviews.at(-1)?.exercise !== 'D';
    return { kind: decode ? 'decode' : 'meaning', rootId, key: `${rootId}:${reviews.length}` };
  });
  const room = Math.min(NEW_ROOTS, MAX_ROOT_REVIEWS - steps.length);
  const fresh = learningOrder(roots)
    .filter((r) => !state.roots[r.id])
    .slice(0, Math.max(0, room));
  for (const r of fresh) steps.push({ kind: 'meaning', rootId: r.id, key: `${r.id}:0` });
  return steps;
}

function shuffle<T>(items: T[], seed: string): T[] {
  const random = seededRandom(seedOf(seed));
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

export interface RootOption {
  id: string;
  label: string;
}

/** Four meanings for "what does it mean?": the root's and three of the same kind. */
export function meaningOptions(root: Root, roots: readonly Root[], seed: string): RootOption[] {
  const others = shuffle(
    roots.filter((r) => r.id !== root.id && r.kind === root.kind && r.meaning !== root.meaning),
    seed,
  ).slice(0, 3);
  return shuffle([root, ...others], `${seed}:order`).map((r) => ({ id: r.id, label: r.meaning }));
}

/** Four meanings for "decode it": the word's and three other decode words'. */
export function decodeOptions(root: Root, roots: readonly Root[], seed: string): RootOption[] {
  const others = shuffle(
    roots.filter((r) => r.id !== root.id),
    seed,
  ).slice(0, 3);
  return shuffle([root, ...others], `${seed}:order`).map((r) => ({
    id: r.id,
    label: r.decode.meaning,
  }));
}

/**
 * The roots in a word, by spelling: a prefix at the start, a suffix at the end, a root
 * anywhere. Short forms invite false matches ("am" in "example"), so forms under three
 * letters are left out, and a prefix or suffix must leave at least four letters.
 */
export function rootsIn(word: string, roots: readonly Root[]): Root[] {
  const w = word.toLowerCase();
  return roots.filter((r) =>
    r.forms.some((form) => {
      if (form.length < 3) return false;
      if (r.kind === 'prefix') return w.startsWith(form) && w.length - form.length >= 4;
      if (r.kind === 'suffix') return w.endsWith(form) && w.length - form.length >= 4;
      return w.includes(form) && w.length > form.length;
    }),
  );
}

/** The decode word's gloss with "?" in place of meanings, for the question. */
export function hiddenGloss(gloss: string): string {
  return gloss.replace(/\([^)]*\)/g, '(?)');
}
