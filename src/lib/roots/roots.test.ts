import { describe, expect, it } from 'vitest';
import { replay } from '../state/reducer';
import { makeEvent } from '../testing/factories';
import { DAY_MS } from '../scheduler/memory';
import {
  buildRootPractice,
  decodeOptions,
  hiddenGloss,
  learningOrder,
  meaningOptions,
  NEW_ROOTS,
  rootsDue,
  rootsIn,
  rootStatus,
} from './roots';
import type { Root, RootKind } from './types';

const root = (id: string, kind: RootKind, meaning: string, forms = [id]): Root => ({
  id,
  kind,
  forms,
  meaning,
  from: 'Latin',
  examples: [],
  decode: { word: `${id}word`, meaning: `Meaning of ${id}word.`, gloss: `${id} (${meaning})` },
});

const ROOTS: Root[] = [
  root('bene', 'prefix', 'good', ['bene']),
  root('circum', 'prefix', 'around'),
  root('mal', 'prefix', 'bad'),
  root('trans', 'prefix', 'across'),
  root('spec', 'root', 'look', ['spec', 'spect', 'spic']),
  root('dict', 'root', 'say', ['dict', 'dic']),
  root('vert', 'root', 'turn', ['vert', 'vers']),
  root('cracy', 'suffix', 'rule by', ['cracy', 'crat']),
  root('phobia', 'suffix', 'fear of'),
];

const review = (rootId: string, t: number, correct = true, exercise: 'M' | 'D' = 'M') =>
  makeEvent({ type: 'root_review', rootId, exercise, correct, rating: correct ? 3 : 1 }, { t });

describe('roots', () => {
  it('meets prefixes, roots and suffixes in turn', () => {
    expect(learningOrder(ROOTS).map((r) => r.id)).toEqual([
      'bene',
      'spec',
      'dict',
      'cracy',
      'circum',
      'vert',
      'phobia',
      'mal',
      'trans',
    ]);
  });

  it('starts with new roots, then brings back due ones, with decode once met twice', () => {
    const first = buildRootPractice(replay([]), ROOTS, 0);
    expect(first.map((s) => `${s.kind}:${s.rootId}`)).toEqual([
      'meaning:bene',
      'meaning:spec',
      'meaning:dict',
      'meaning:cracy',
    ]);
    expect(first).toHaveLength(NEW_ROOTS);

    const t0 = 1_000 * DAY_MS;
    const state = replay([review('spec', t0), review('spec', t0 + 3 * DAY_MS), review('bene', t0)]);
    const later = t0 + 60 * DAY_MS;
    expect(rootsDue(state, later)).toEqual(['bene', 'spec']);
    const steps = buildRootPractice(state, ROOTS, later);
    expect(steps.slice(0, 2).map((s) => `${s.kind}:${s.rootId}`)).toEqual([
      'meaning:bene',
      'decode:spec',
    ]);
    // Then new ones the practice has room for.
    expect(steps.slice(2).map((s) => s.rootId)).toEqual(['dict', 'cracy', 'circum', 'vert']);
    expect(rootStatus(state.roots.spec)).toBe('learning');
    expect(rootStatus(undefined)).toBe('new');
  });

  it('offers four meanings, one right, of the same kind', () => {
    const options = meaningOptions(ROOTS[0]!, ROOTS, 'x');
    expect(options).toHaveLength(4);
    expect(options.filter((o) => o.id === 'bene')).toEqual([{ id: 'bene', label: 'good' }]);
    expect(options.every((o) => ROOTS.find((r) => r.id === o.id)!.kind === 'prefix')).toBe(true);
    expect(meaningOptions(ROOTS[0]!, ROOTS, 'x')).toEqual(options);
    const decode = decodeOptions(ROOTS[4]!, ROOTS, 'y');
    expect(decode.map((o) => o.label)).toContain('Meaning of specword.');
  });

  it('finds roots in words without short false matches', () => {
    const ids = (w: string) => rootsIn(w, ROOTS).map((r) => r.id);
    expect(ids('circumspect')).toEqual(['circum', 'spec']);
    expect(ids('benediction')).toEqual(['bene', 'dict']);
    expect(ids('bureaucracy')).toEqual(['cracy']);
    expect(ids('reverse')).toEqual(['vert']);
    expect(ids('malign')).toEqual([]); // "mal" + too little left
    expect(ids('spec')).toEqual([]);
  });

  it('hides the meanings in a gloss until you answer', () => {
    expect(hiddenGloss('circum (around) + spect (look)')).toBe('circum (?) + spect (?)');
  });
});
